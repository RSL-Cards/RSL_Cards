import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema/index.js";
import { env } from "../config/index.js";

const isTest = process.env.NODE_ENV === "test";
const connectionString = isTest && env.TEST_DATABASE_URL ? env.TEST_DATABASE_URL : env.DATABASE_URL;

const isProduction = process.env.NODE_ENV === "production" || (connectionString && connectionString.includes("rds.amazonaws.com"));

const pool = new pg.Pool({
  connectionString,
  min: env.DB_POOL_MIN,
  max: env.DB_POOL_MAX,
  ssl: isProduction ? { rejectUnauthorized: false } : undefined,
  // Every session runs in UTC. Sent as a startup parameter so it is set before the
  // connection is handed out; the old un-awaited `SET timezone` in a 'connect' handler
  // overlapped the caller's first query (pg's "client is already executing a query"
  // deprecation warning, which becomes an error in pg 9).
  options: "-c TimeZone=UTC",
});

import { DefaultLogger, LogWriter } from "drizzle-orm/logger";
import { logger } from "../lib/logger.js";

class DbLogWriter implements LogWriter {
  write(message: string) {
    // Only log actual SQL queries to avoid noise, stripping the generic "Query: " prefix if present
    const cleanMsg = message.replace(/^Query: /, "");
    logger.info(`[DB] ${cleanMsg}`);
  }
}

const dbLogger = new DefaultLogger({ writer: new DbLogWriter() });
export const db = drizzle(pool, { schema, logger: dbLogger });

import { migrate } from "drizzle-orm/node-postgres/migrator";
import fs from "node:fs";
import path from "node:path";

// Arbitrary constant identifying the migration lock among Postgres advisory locks.
const MIGRATION_LOCK_ID = 727274;

/**
 * Applies pending migrations. Throws on failure so the caller can refuse to serve traffic on a
 * half-migrated schema. A Postgres advisory lock stops several tasks from migrating at once.
 */
export async function runMigrations() {
  const possiblePaths = [
    "/app/packages/shared-db/drizzle",
    path.resolve(process.cwd(), "../packages/shared-db/drizzle"),
    path.resolve(process.cwd(), "./packages/shared-db/drizzle"),
  ];

  const drizzlePath = possiblePaths.find((p) => fs.existsSync(p));
  if (!drizzlePath) {
    throw new Error("Could not find drizzle migrations directory!");
  }

  const lockClient = await pool.connect();
  try {
    await lockClient.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK_ID]);
    logger.info(`[DB] Running migrations from ${drizzlePath}...`);
    await migrate(db, { migrationsFolder: drizzlePath });
    logger.info("[DB] Migrations executed successfully!");
  } finally {
    await lockClient.query("SELECT pg_advisory_unlock($1)", [MIGRATION_LOCK_ID]).catch(() => {});
    lockClient.release();
  }
}

export async function testDbConnection() {
  try {
    const client = await pool.connect();
    client.release();
    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}

export async function closeDb() {
  await pool.end();
}
