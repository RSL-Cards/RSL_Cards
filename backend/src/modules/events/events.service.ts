import type { EventsRepository, AppEventRow } from "./events.repository.js";

/** Most events accepted in one request; the app sends batches of up to 20. */
export const MAX_EVENTS_PER_BATCH = 50;
const MAX_PROPS = 10;
const MAX_STRING = 100;
const EVENT_NAME = /^[a-z][a-z0-9_]{0,63}$/;
const PROP_KEY = /^[a-z][a-z0-9_]{0,39}$/;
/** Device clocks drift and batches can wait offline; outside this window, use server time. */
const MAX_PAST_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FUTURE_MS = 5 * 60 * 1000;

type PropValue = string | number | boolean | null;

function cleanProps(raw: unknown): Record<string, PropValue> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: Record<string, PropValue> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (Object.keys(out).length >= MAX_PROPS) break;
    if (!PROP_KEY.test(key)) continue;
    if (value === null || typeof value === "boolean") out[key] = value;
    else if (typeof value === "number" && Number.isFinite(value)) out[key] = value;
    else if (typeof value === "string") out[key] = value.slice(0, MAX_STRING);
    // Nested objects and arrays are dropped: props stay flat and small.
  }
  return Object.keys(out).length ? out : null;
}

function shortString(value: unknown, max: number): string | null {
  return typeof value === "string" && value.length > 0 ? value.slice(0, max) : null;
}

function clampTime(raw: unknown, now: Date): Date {
  const t = typeof raw === "string" || typeof raw === "number" ? new Date(raw) : null;
  if (!t || Number.isNaN(t.getTime())) return now;
  const diff = t.getTime() - now.getTime();
  return diff > MAX_FUTURE_MS || diff < -MAX_PAST_MS ? now : t;
}

/**
 * Turns an untrusted batch from the app into rows to store. Anything malformed
 * is dropped rather than rejected, so one bad event never loses the rest.
 */
export function sanitizeBatch(userId: string, body: unknown, now = new Date()): AppEventRow[] {
  const batch = (body as { events?: unknown })?.events;
  if (!Array.isArray(batch)) return [];
  const sessionId = shortString((body as any).sessionId, 40);
  const platformRaw = (body as any).platform;
  const platform = platformRaw === "ios" || platformRaw === "android" ? platformRaw : null;
  const appVersion = shortString((body as any).appVersion, 20);

  const rows: AppEventRow[] = [];
  for (const e of batch.slice(0, MAX_EVENTS_PER_BATCH)) {
    if (!e || typeof e !== "object") continue;
    const name = (e as any).name;
    if (typeof name !== "string" || !EVENT_NAME.test(name)) continue;
    const screen = name === "screen" ? shortString((e as any).screen, 200) : null;
    if (name === "screen" && !screen) continue;
    rows.push({
      userId,
      name,
      screen,
      props: cleanProps((e as any).props),
      sessionId,
      platform,
      appVersion,
      occurredAt: clampTime((e as any).at, now),
    });
  }
  return rows;
}

export class EventsService {
  constructor(private readonly repository: EventsRepository) {}

  async record(userId: string, body: unknown) {
    const rows = sanitizeBatch(userId, body);
    if (rows.length) await this.repository.insertMany(rows);
    return { accepted: rows.length };
  }
}
