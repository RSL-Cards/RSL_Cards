import { describe, expect, test } from "bun:test";
import { sanitizeBatch, MAX_EVENTS_PER_BATCH } from "./events.service.js";

const USER = "00000000-0000-4000-8000-000000000001";
const NOW = new Date("2026-12-14T12:00:00Z");

describe("sanitizeBatch", () => {
  test("keeps valid events with the batch's session, platform and version", () => {
    const rows = sanitizeBatch(
      USER,
      {
        sessionId: "s1",
        platform: "ios",
        appVersion: "1.0.1",
        events: [
          { name: "screen", screen: "/buy/scan", at: "2026-12-14T11:59:00Z" },
          { name: "deal_saved", props: { type: "buy", cards: 1, offline: false }, at: "2026-12-14T11:59:30Z" },
        ],
      },
      NOW,
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ userId: USER, name: "screen", screen: "/buy/scan", sessionId: "s1", platform: "ios", appVersion: "1.0.1", props: null });
    expect(rows[1]).toMatchObject({ name: "deal_saved", screen: null, props: { type: "buy", cards: 1, offline: false } });
    expect(rows[1].occurredAt.toISOString()).toBe("2026-12-14T11:59:30.000Z");
  });

  test("returns nothing for a body without an events array", () => {
    expect(sanitizeBatch(USER, null, NOW)).toEqual([]);
    expect(sanitizeBatch(USER, { events: "nope" }, NOW)).toEqual([]);
  });

  test("drops bad names and screen events without a screen, keeps the rest", () => {
    const rows = sanitizeBatch(
      USER,
      { events: [{ name: "Bad Name" }, { name: "x".repeat(65) }, { name: "screen" }, 42, null, { name: "show_started" }] },
      NOW,
    );
    expect(rows.map((r) => r.name)).toEqual(["show_started"]);
  });

  test("keeps props flat, short and limited", () => {
    const props: Record<string, unknown> = {
      nested: { a: 1 },
      list: [1, 2],
      "Bad-Key": "x",
      long: "y".repeat(500),
      nan: Number.NaN,
    };
    for (let i = 0; i < 20; i++) props[`k${i}`] = i;
    const [row] = sanitizeBatch(USER, { events: [{ name: "deal_saved", props }] }, NOW);
    expect(row.props).not.toHaveProperty("nested");
    expect(row.props).not.toHaveProperty("list");
    expect(row.props).not.toHaveProperty("Bad-Key");
    expect(row.props).not.toHaveProperty("nan");
    expect((row.props!.long as string).length).toBe(100);
    expect(Object.keys(row.props!).length).toBe(10);
  });

  test("uses server time for missing, invalid, far-past or future timestamps", () => {
    const rows = sanitizeBatch(
      USER,
      {
        events: [
          { name: "a" },
          { name: "b", at: "not a date" },
          { name: "c", at: "2026-11-01T00:00:00Z" },
          { name: "d", at: "2026-12-15T00:00:00Z" },
          { name: "e", at: "2026-12-10T00:00:00Z" },
        ],
      },
      NOW,
    );
    expect(rows.slice(0, 4).every((r) => r.occurredAt.getTime() === NOW.getTime())).toBe(true);
    expect(rows[4].occurredAt.toISOString()).toBe("2026-12-10T00:00:00.000Z");
  });

  test("ignores unknown platforms and caps the batch size", () => {
    const events = Array.from({ length: MAX_EVENTS_PER_BATCH + 25 }, () => ({ name: "screen", screen: "/" }));
    const rows = sanitizeBatch(USER, { platform: "windows", events }, NOW);
    expect(rows).toHaveLength(MAX_EVENTS_PER_BATCH);
    expect(rows[0].platform).toBeNull();
  });
});
