import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { swagger } from "@elysiajs/swagger";
import { env } from "./config/index.js";
import { logger } from "./lib/logger.js";
import { bodyForLog, urlForLog } from "./lib/redact.js";
import { testDbConnection, runMigrations } from "./db/index.js";
import { redisAdapter } from "./adapters/redis.adapter.js";
import { bullMqAdapter } from "./adapters/bullmq.adapter.js";
import { initWorker } from "./worker.js";
import { authModule } from "./modules/auth/index.js";
import { userModule } from "./modules/user/index.js";
import { inventoryModule } from "./modules/inventory/index.js";
import { transactionModule } from "./modules/transaction/index.js";
import { cardDbModule } from "./modules/card-db/index.js";
import { aiNarrativeModule } from "./modules/ai-narrative/index.js";
import { notificationModule } from "./modules/notification/index.js";
import { analyticsModule } from "./modules/analytics/index.js";
import { adminModule } from "./modules/admin/index.js";
import { superAdminModule } from "./modules/super-admin/index.js";
import { listingModule } from "./modules/listing/index.js";
import { assistantModule } from "./modules/assistant/index.js";
import { contactModule, supportModule } from "./modules/contact/index.js";
import { webDashboardModule } from "./modules/web-dashboard/index.js";
import { batchRouter } from "./modules/batch/index.js";
import { showcaseModule } from "./modules/showcase/index.js";
import { dailyLogsModule } from "./modules/daily-logs/index.js";
import { eventsModule } from "./modules/events/index.js";

import { verifyToken } from "./lib/jwt.js";
import { errorMiddleware } from "./errors/error.middleware.js";
import { promMetrics, getPrometheusOutput } from "./lib/metrics.js";

function getApiTaskName(method: string, path: string) {
  if (path.includes("/v1/transactions/buy")) return "Record Buy Transaction";
  if (path.includes("/v1/transactions/sell")) return "Record Sell Transaction";
  if (path.includes("/v1/inventory/summary")) return "Fetch Inventory Summary";
  if (path.includes("/v1/inventory") && method === "GET") return "Fetch Inventory List";
  if (path.includes("/v1/inventory") && method === "POST") return "Add to Inventory";
  if (path.includes("/v1/analytics/daily")) return "Fetch Daily Analytics";
  if (path.includes("/v1/analytics/today-activity")) return "Fetch Today's Activity";
  if (path.includes("/v1/analytics/dashboard")) return "Fetch Dashboard Data";
  if (path.includes("/v1/narratives/scan-barcode")) return "Scan Barcode";
  if (path.includes("/v1/narratives/scan-card")) return "AI Card Scan";
  if (path.includes("/v1/auth/login")) return "User Login";
  
  const segments = path.split("/").filter(Boolean);
  const resource = segments[1] || "unknown";
  return `${method} ${resource.toUpperCase()}`;
}

const app = new Elysia()
  // @ts-ignore
  .use(cors() as any)
  // API docs are only served outside production so the full route map isn't public.
  // @ts-ignore
  .use((env.NODE_ENV === "production" ? new Elysia() : swagger()) as any)
  .use(errorMiddleware)
  // Advanced HTTP Request & Response Observability & Trace Logging Middleware
  .onRequest((ctx: any) => {
    const startTime = Date.now();
    const startCpu = process.cpuUsage();
    const traceId = `tr_${startTime.toString(36)}_${Math.random().toString(36).substring(2, 7)}`;
    (ctx as any).requestStartTime = startTime;
    (ctx as any).requestStartCpu = startCpu;
    (ctx as any).traceId = traceId;

    let urlPath = "";
    try {
      const url = new URL(ctx.request.url);
      urlPath = `${url.pathname}${url.search}`;
    } catch {
      urlPath = ctx.request.url;
    }
    (ctx as any).urlPath = urlPath;
    // Version of the URL that is safe to log (?token=, ?code=, ?state= masked)
    (ctx as any).logPath = urlForLog(urlPath);

    if (!urlPath.startsWith("/health") && !urlPath.startsWith("/metrics")) {
      const pathOnly = urlPath.split("?")[0];
      const taskName = getApiTaskName(ctx.request.method, pathOnly);
      logger.info(`[TRACE ${traceId}] ──► START [${taskName}] ${ctx.request.method} ${(ctx as any).logPath}`);
    }
  })
  .onAfterResponse((ctx: any) => {
    const startTime = (ctx as any).requestStartTime || Date.now();
    const traceId = (ctx as any).traceId || "no_trace";
    const duration = Date.now() - startTime;
    const status = ctx.set.status || 200;
    const urlPath = (ctx as any).urlPath || ctx.request.url;

    // Record Prometheus Metrics
    promMetrics.totalRequests++;
    promMetrics.statusCodes[status] = (promMetrics.statusCodes[status] || 0) + 1;
    promMetrics.requestDurations.push(duration);
    if (promMetrics.requestDurations.length > 2000) promMetrics.requestDurations.shift();

    if (ctx.set && ctx.set.headers) {
      ctx.set.headers["X-Trace-Id"] = traceId;
    }

    if (!urlPath.startsWith("/health") && !urlPath.startsWith("/metrics")) {
      const userId = ctx.request.headers.get("x-user-id") || "guest";
      
      // Bodies are logged only after secrets (passwords, codes, tokens) are
      // masked, and never for auth routes. See src/lib/redact.ts.
      let reqStr = "";
      if (ctx.request.method !== "GET" && ctx.body) {
        const b = bodyForLog(urlPath, ctx.body);
        if (b) reqStr = ` | Req: ${b}`;
      }

      let resStr = "";
      if (ctx.response) {
        const r = bodyForLog(urlPath, ctx.response);
        if (r) resStr = ` | Res: ${r}`;
      }

      logger.info(`[TRACE ${traceId}] ◄── END ${ctx.request.method} ${(ctx as any).logPath || urlForLog(urlPath)} - ${status} (${duration}ms) | User: ${userId}${reqStr}${resStr}`);
    }
  })
  .use(showcaseModule)
  .onBeforeHandle(async (ctx: any) => {
    const request = ctx.request;
    const authHeader = request.headers.get("authorization");
    const traceId = (ctx as any).traceId || "no_trace";
    const urlPath = (ctx as any).urlPath || request.url;
    const startTime = (ctx as any).requestStartTime || Date.now();

    let token = "";
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.slice(7);
    } else {
      try {
        const url = new URL(request.url);
        token = url.searchParams.get("token") || "";
      } catch (e) {}
    }

    // Identity headers are trusted by every controller and role guard, so they
    // must only ever come from a verified token. Whatever the client sent for
    // x-user-id / x-user-role / x-service-key is ignored; without a valid token
    // these headers read as absent (the request is anonymous).
    let identity: { userId: string; userRole: string } | null = null;
    if (token) {
      try {
        const payload = await verifyToken(token, env);
        // Refresh tokens carry a userId too, but only /auth/refresh may use them
        // (it reads the token from the body and checks it itself).
        if (payload && payload.userId && payload.type === "access") {
          identity = { userId: String(payload.userId), userRole: String(payload.role || "guest") };
          if (!urlPath.startsWith("/health") && !urlPath.startsWith("/metrics")) {
            logger.info(`[TRACE ${traceId}] ├── AUTH OK (User: ${identity.userId}, Role: ${identity.userRole}) [${Date.now() - startTime}ms]`);
          }
        }
      } catch (err) {
        logger.debug(`[TRACE ${traceId}] ├── AUTH FAILED: ${(err as Error).message}`);
      }
    }

    const originalGet = request.headers.get.bind(request.headers);
    (request.headers as any).get = (name: string) => {
      const lower = name.toLowerCase();
      if (lower === "x-user-id") return identity ? identity.userId : null;
      if (lower === "x-user-role") return identity ? identity.userRole : null;
      if (lower === "x-service-key") return identity ? env.INTERNAL_SERVICE_KEY || "internal_key" : null;
      return originalGet(name);
    };
  })
  .use(authModule)
  .use(userModule)
  .use(inventoryModule)
  .use(transactionModule)
  .use(cardDbModule)
  .use(aiNarrativeModule)
  .use(notificationModule)
  .use(analyticsModule)
  .use(adminModule)
  .use(superAdminModule)
  .use(listingModule)
  .use(assistantModule)
  // Handle root-level eBay callback (from eBay developer portal RuName)
  .get("/ebay/callback", ({ request }: any) => {
    const url = new URL(request.url);
    return Response.redirect(`/v1/users/ebay/callback${url.search}`, 302);
  })
  .get("/.well-known/assetlinks.json", ({ set }: any) => {
    set.headers["content-type"] = "application/json";
    return [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "com.rslcards.dealer",
          "sha256_cert_fingerprints": [
            "42:DD:82:AD:EF:EE:9E:22:85:A1:45:12:04:1F:EC:EF:66:C6:F7:DE:5E:4C:1D:27:2C:34:E8:90:5D:60:AC:58"
          ]
        }
      }
    ];
  })
  .get("/", () => ({ status: "ok", service: "RSL Cards API", version: "1.0.0" }))
  .get("/favicon.ico", ({ set }) => {
    set.status = 204;
    return "";
  })
  .use(contactModule)
  .use(supportModule)
  .use(webDashboardModule)
  .use(batchRouter)
  .use(dailyLogsModule)
  .use(eventsModule)
  // Prometheus Metrics Scrape Endpoint
  .get("/metrics", ({ request }: any) => {
    // In production the scraper must send `Authorization: Bearer <INTERNAL_SERVICE_KEY>`.
    if (env.NODE_ENV === "production" && request.headers.get("authorization") !== `Bearer ${env.INTERNAL_SERVICE_KEY}`) {
      return new Response("Unauthorized", { status: 401 });
    }
    return new Response(getPrometheusOutput(), {
      headers: { "Content-Type": "text/plain; version=0.0.4" },
    });
  })
  // Highly comprehensive Health Check Endpoint mapping DB, Redis, BullMQ, and backend systems
  .get("/health", async (ctx: any) => {
    let dbStatus = { ok: false };
    let redisStatus: any = { status: "unhealthy" };
    let bullMqStatus: any = { status: "unhealthy" };

    try { dbStatus = await testDbConnection(); } catch (e) {}
    try { redisStatus = await redisAdapter.checkHealth(); } catch (e) {}
    try { bullMqStatus = await bullMqAdapter.checkHealth(); } catch (e) {}

    const isHealthy = dbStatus.ok && redisStatus.status === "healthy" && bullMqStatus.status === "healthy";
    
    ctx.set.status = 200; // Return 200 OK for container liveness check

    return {
      status: isHealthy ? "healthy" : "degraded",
      timestamp: new Date().toISOString(),
      service: {
        uptime: process.uptime(),
        memoryUsage: process.memoryUsage(),
        bunVersion: Bun.version,
        platform: process.platform,
      },
      database: {
        status: dbStatus.ok ? "healthy" : "unhealthy",
        error: dbStatus.ok ? undefined : (dbStatus as any).error?.message || String((dbStatus as any).error || "Database connection failed"),
      },
      redis: redisStatus,
      bullmq: bullMqStatus,
    };
  })
  .listen({
    port: env.PORT || 8080,
    hostname: "0.0.0.0",
    // Card scans arrive as base64 images; cap request bodies so one request can't exhaust the 512 MB task.
    maxRequestBodySize: 25 * 1024 * 1024,
  });

// Start background worker, run DB migrations, and scheduled jobs
runMigrations().catch((err) => {
  logger.error(`[DB] Migration error: ${err instanceof Error ? err.message : String(err)}`);
  // Serving requests against a half-migrated schema corrupts data or fails unpredictably. In production,
  // exit so ECS keeps the previous healthy task running instead of switching traffic to this one.
  if (env.NODE_ENV === "production") process.exit(1);
});
initWorker();
bullMqAdapter.startCronJobs().catch(err => logger.error(`Cron init failed: ${err}`));

logger.info(`🚀 Backend Monorepo running at ${app.server?.hostname}:${app.server?.port}`);

export type App = typeof app;
