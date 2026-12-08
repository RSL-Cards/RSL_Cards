import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { SoldCompsService, compsApiRowToItem, resetSoldCompsStateForTests } from "./sold-comps.service.js";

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

const bothKeys = { SOLD_COMPS_KEY: "sold-key", COMPSAPI_KEY: "comps-key" } as any;

function compsRow(id: string, lastSold: string, price = 25, shipping: number | null = 4.5) {
  return {
    item_id: id,
    title: `Card ${id}`,
    last_sold: lastSold,
    price,
    units_sold: 1,
    total_sales: price,
    format: "FIXED_PRICE",
    shipping_cost: shipping,
    url: `https://www.ebay.com/itm/${id}`,
  };
}

function compsPage(rows: any[], nextPage = false) {
  return { ok: true, query: "card", page: 1, count: rows.length, items: rows, next_page: nextPage };
}

/** Routes fetch by host; records every URL and header set. */
function mockProviders(handlers: { comps?: (url: URL) => Response; sold?: (url: URL) => Response }) {
  const calls = { comps: [] as URL[], sold: [] as URL[], compsHeaders: [] as Record<string, string>[] };
  globalThis.fetch = (async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    if (url.host === "api.compsapi.com") {
      calls.comps.push(url);
      calls.compsHeaders.push((init?.headers ?? {}) as Record<string, string>);
      return handlers.comps ? handlers.comps(url) : new Response("no handler", { status: 500 });
    }
    calls.sold.push(url);
    return handlers.sold ? handlers.sold(url) : new Response(JSON.stringify(page(2, false)), { status: 200 });
  }) as any;
  return calls;
}

describe("CompsAPI as the first provider", () => {
  test("maps a CompsAPI row to the app's sold item shape", () => {
    expect(compsApiRowToItem(compsRow("111", "2026-12-06T23:57:00Z", 75, 5))).toMatchObject({
      itemId: "111",
      endedAt: "2026-12-06T23:57:00Z",
      soldPrice: "75.00",
      soldCurrency: "USD",
      shippingPrice: "5.00",
      totalPrice: "80.00",
      url: "https://www.ebay.com/itm/111",
    });
    expect(compsApiRowToItem(compsRow("112", "2026-12-06T23:57:00Z", 10, null))?.shippingPrice).toBeNull();
    expect(compsApiRowToItem({ item_id: "x", price: "n/a", last_sold: "2026-12-06T00:00:00Z" })).toBeNull();
  });

  test("uses CompsAPI when its key is set and does not call sold-comps.com", async () => {
    const calls = mockProviders({
      comps: () => new Response(JSON.stringify(compsPage([compsRow("1", "2026-12-01T10:00:00Z")])), { status: 200 }),
    });

    const res = await new SoldCompsService(bothKeys).getSoldItems("2018 Topps Update Acuna US250");
    expect(res.provider).toBe("compsapi");
    expect(res.items).toHaveLength(1);
    expect(calls.sold).toHaveLength(0);
    expect(calls.comps[0].pathname).toBe("/v1/sold");
    expect(calls.comps[0].searchParams.get("q")).toBe("2018 Topps Update Acuna US250");
    expect(calls.comps[0].searchParams.get("site")).toBe("US");
    expect(calls.compsHeaders[0]["X-API-Key"]).toBe("comps-key");
    expect(calls.compsHeaders[0]["User-Agent"]).toBeTruthy();
  });

  test("falls back to sold-comps.com when CompsAPI fails", async () => {
    const calls = mockProviders({ comps: () => new Response("boom", { status: 500 }) });

    const res = await new SoldCompsService(bothKeys).getSoldItems("card");
    expect(res.provider).toBe("sold-comps");
    expect(calls.comps).toHaveLength(1);
    expect(calls.sold).toHaveLength(1);
  });

  test("after CompsAPI says the quota is reached, lookups go straight to sold-comps.com", async () => {
    const calls = mockProviders({
      comps: () => new Response(JSON.stringify({ ok: false, error: "quota_reached" }), { status: 429 }),
    });

    const service = new SoldCompsService(bothKeys);
    await service.getSoldItems("card one");
    await service.getSoldItems("card two");
    await new SoldCompsService(bothKeys).getSoldItems("card three");
    expect(calls.comps).toHaveLength(1);
    expect(calls.sold).toHaveLength(3);
  });

  test("a rejected CompsAPI key is not retried on every lookup", async () => {
    const calls = mockProviders({
      comps: () => new Response(JSON.stringify({ ok: false, error: "bad key" }), { status: 401 }),
    });

    const service = new SoldCompsService(bothKeys);
    await service.getSoldItems("card one");
    await service.getSoldItems("card two");
    expect(calls.comps).toHaveLength(1);
    expect(calls.sold).toHaveLength(2);
  });

  test("with only a CompsAPI key, its errors are reported", async () => {
    mockProviders({ comps: () => new Response("boom", { status: 500 }) });
    await expect(
      new SoldCompsService({ COMPSAPI_KEY: "comps-key" } as any).getSoldItems("card"),
    ).rejects.toThrow("CompsAPI failed (500)");
  });

  test("grade requests for one card running at once share a single fetch", async () => {
    const calls = mockProviders({
      comps: (url) => {
        const p = Number(url.searchParams.get("page") ?? "1");
        return new Response(JSON.stringify(compsPage([compsRow(`p${p}`, "2026-12-05T09:00:00Z")], p < 3)), {
          status: 200,
        });
      },
    });

    // The app asks for raw, PSA 10, PSA 9 … at the same time; the repository sends all of them
    // the same base search, so the provider sees each page once.
    const service = new SoldCompsService(bothKeys);
    await Promise.all(
      Array.from({ length: 8 }, () => service.getAllPagesSoldItems("Shohei Ohtani 2018 Topps Update #US189")),
    );
    expect(calls.comps).toHaveLength(3);
  });

  test("a delta fetch sends a date window and keeps newer rows even when pages are not newest-first", async () => {
    const stored = new Date("2026-12-01T12:00:00Z");
    const calls = mockProviders({
      comps: (url) => {
        const p = Number(url.searchParams.get("page") ?? "1");
        if (p === 1) {
          // Out of order: an already-stored sale sits before a newer one.
          return new Response(
            JSON.stringify(
              compsPage([compsRow("old", "2026-12-01T08:00:00Z"), compsRow("new1", "2026-12-03T09:00:00Z")], true),
            ),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify(compsPage([compsRow("new2", "2026-12-05T09:00:00Z")], false)), {
          status: 200,
        });
      },
    });

    const res = await new SoldCompsService(bothKeys).getAllPagesSoldItems("card", { minSoldAt: stored });
    expect(calls.comps[0].searchParams.get("start")).toBe("2026-12-01");
    expect(calls.comps).toHaveLength(2);
    expect(res.items.map((i) => i.itemId)).toEqual(["new2", "new1"]);
    expect(res.totalItems).toBe(2);
  });
});
