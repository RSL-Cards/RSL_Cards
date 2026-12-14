import { Elysia } from "elysia";
import { UnauthorizedError } from "../../errors/index.js";
import { EventsRepository } from "./events.repository.js";
import { EventsService } from "./events.service.js";

const service = new EventsService(new EventsRepository());

/**
 * POST /v1/events: a batch of product events from the signed-in app user.
 * Body: { sessionId?, platform?, appVersion?, events: [{ name, screen?, props?, at }] }
 * Malformed events are dropped; the response says how many were stored.
 */
export const eventsModule = new Elysia({ prefix: "/v1/events" }).post("/", async ({ request, body, set }) => {
  const userId = request.headers.get("x-user-id");
  if (!userId || userId === "guest") throw new UnauthorizedError("Authentication is required");
  const result = await service.record(userId, body);
  set.status = 202;
  return result;
});
