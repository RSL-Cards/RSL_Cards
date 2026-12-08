import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { SoldCompsService, resetSoldCompsStateForTests } from "./sold-comps.service.js";

const realFetch = globalThis.fetch;
const env = { SOLD_COMPS_KEY: "test-key" } as any;

function page(items: number, hasNextPage = true, startAt = Date.now()) {
  return {
    keyword: "card",
    totalItems: 10_000,
    hasNextPage,
    items: Array.from({ length: items }, (_, i) => ({
      itemId: `${startAt}-${i}`,
      url: "",
      title: "Card",
      endedAt: new Date(startAt - i * 60_000).toISOString(),
      soldPrice: "10",
      soldCurrency: "USD",
      shippingPrice: null,
      totalPrice: "10",
      sellerUsername: "s",
      sellerPositivePercent: 100,
      sellerFeedbackScore: 1,
    })),
  };
}

beforeEach(() => resetSoldCompsStateForTests());
afterEach(() => {
  globalThis.fetch = realFetch;
  resetSoldCompsStateForTests();
});

describe("SoldCompsService request usage", () => {
  test("separate service instances share one cache, so a repeat lookup costs nothing", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      return new Response(JSON.stringify(page(5, false)), { status: 200 });
    }) as any;

    await new SoldCompsService(env).getSoldItems("2020 Prizm Luka");
    await new SoldCompsService(env).getSoldItems("2020 Prizm Luka");
    expect(calls).toBe(1);
  });

  test("a first fetch with nothing stored stops after 3 pages", async () => {
    let calls = 0;
    globalThis.fetch = (async (url: string) => {
      calls++;
      const n = Number(new URL(url).searchParams.get("page"));
      return new Response(JSON.stringify(page(240, true, Date.now() - n * 1e9)), { status: 200 });
    }) as any;

    await new SoldCompsService(env).getAllPagesSoldItems("popular card");
    expect(calls).toBe(3);
  });

  test("a delta fetch stops at the newest stored sale", async () => {
    let calls = 0;
    const now = Date.now();
    globalThis.fetch = (async () => {
      calls++;
      return new Response(JSON.stringify(page(240, true, now)), { status: 200 });
    }) as any;

    // Newest stored sale is 10 minutes ago: page 1 already reaches it.
    await new SoldCompsService(env).getAllPagesSoldItems("card", { minSoldAt: new Date(now - 10 * 60_000) });
    expect(calls).toBe(1);
  });

  test("after a quota_exceeded answer, lookups stop until the reset time", async () => {
    let calls = 0;
    const resetAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    globalThis.fetch = (async () => {
      calls++;
      return new Response(
        JSON.stringify({ code: "quota_exceeded", error: "Monthly quota exceeded", reset_at: resetAt }),
        { status: 429 },
      );
    }) as any;

    const service = new SoldCompsService(env);
    await expect(service.getSoldItems("card one")).rejects.toThrow("SoldComps API failed (429)");
    await expect(service.getSoldItems("card two")).rejects.toThrow("quota used up");
    await expect(new SoldCompsService(env).getSoldItems("card three")).rejects.toThrow("quota used up");
    expect(calls).toBe(1);
  });

  test("other errors do not pause lookups", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      return new Response("Internal error", { status: 500 });
    }) as any;

    const service = new SoldCompsService(env);
    await expect(service.getSoldItems("card one")).rejects.toThrow("(500)");
    await expect(service.getSoldItems("card two")).rejects.toThrow("(500)");
    expect(calls).toBe(2);
  });
});
