import type { Env } from "../../config/index.js";

export interface SoldCompsItem {
  itemId: string;
  url: string;
  title: string;
  endedAt: string;
  soldPrice: string;
  soldCurrency: string;
  shippingPrice: string | null;
  totalPrice: string;
  sellerUsername: string;
  sellerPositivePercent: number;
  sellerFeedbackScore: number;
  itemCondition?: string;
}

export interface SoldCompsResponse {
  keyword: string;
  totalItems: number;
  hasNextPage: boolean;
  items: SoldCompsItem[];
  /** Which API answered. CompsAPI rows are not guaranteed newest-first across pages. */
  provider?: "compsapi" | "sold-comps";
}

// Two eBay sold-listing providers, tried in this order:
// 1. CompsAPI (compsapi.com), when COMPSAPI_KEY is set. One row per listing (a listing that sold
//    several units appears once), prices in USD, up to 3 years of history.
// 2. sold-comps.com, when SOLD_COMPS_KEY is set, as the fallback.
// A provider whose monthly quota is used up is skipped until its reset, so lookups go straight
// to the other one.
const COMPSAPI_BASE_URL = "https://api.compsapi.com/v1";
const COMPSAPI_MAX_HISTORY_DAYS = 1095;
const COMPSAPI_SITES: Record<string, string> = {
  "ebay.com": "US",
  "ebay.co.uk": "UK",
  "ebay.de": "DE",
  "ebay.fr": "FR",
  "ebay.it": "IT",
  "ebay.es": "ES",
  "ebay.ca": "CA",
  "ebay.com.au": "AU",
};
const COMPSAPI_CONDITIONS = new Set(["new", "open_box", "refurbished", "used", "parts"]);
let compsApiPausedUntil = 0;

function nextUtcMonthStart(now = Date.now()) {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}

function money(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Maps one CompsAPI /v1/sold row to the shape the rest of the app already uses. */
export function compsApiRowToItem(row: any): SoldCompsItem | null {
  const price = money(row?.price);
  const endedAt = row?.last_sold ?? row?.ended_at;
  if (price === null || !endedAt) return null;
  const shipping = row?.shipping_cost == null ? null : money(row.shipping_cost);
  return {
    itemId: row.item_id != null ? String(row.item_id) : "",
    url: row.url ?? "",
    title: row.title ?? "",
    endedAt: String(endedAt),
    soldPrice: price.toFixed(2),
    soldCurrency: "USD",
    shippingPrice: shipping === null ? null : shipping.toFixed(2),
    totalPrice: (price + (shipping ?? 0)).toFixed(2),
    // CompsAPI does not return seller details.
    sellerUsername: "",
    sellerPositivePercent: 0,
    sellerFeedbackScore: 0,
  };
}

function newestFirst(a: SoldCompsItem, b: SoldCompsItem) {
  return new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime();
}

// Every page fetched from sold-comps.com counts against the plan's monthly request quota,
// so lookups are shared and reused as much as possible:
// - One cache and one in-flight map for the whole process. The service is constructed in
//   several places (worker, listings, inventory, scanner, assistant); per-instance caches
//   meant the same card was fetched again by each of them.
// - Results are reused for CACHE_TTL_MS. Sold history only grows by a few sales a day.
// - When the API says the monthly quota is used up, calls stop until its reset time instead
//   of being refused one by one.
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
const sharedCache = new Map<string, { data: SoldCompsResponse; timestamp: number }>();
const sharedInFlight = new Map<string, Promise<SoldCompsResponse>>();
let quotaPausedUntil = 0;

/** First fetch of a keyword with nothing stored yet: 3 pages (up to 720 sales) is plenty. */
export const INITIAL_FETCH_MAX_PAGES = 3;
/** Delta fetches stop at the newest stored sale, so they rarely need more than one page. */
export const DELTA_FETCH_MAX_PAGES = 10;

function rememberResult(key: string, data: SoldCompsResponse) {
  if (sharedCache.size >= CACHE_MAX_ENTRIES) {
    const oldest = sharedCache.keys().next().value;
    if (oldest !== undefined) sharedCache.delete(oldest);
  }
  sharedCache.set(key, { data, timestamp: Date.now() });
}

/** Reads the reset time from a quota_exceeded response; falls back to one hour. */
function quotaResetTime(body: string) {
  try {
    const parsed = JSON.parse(body);
    if (parsed?.code === "quota_exceeded") {
      const reset = Date.parse(parsed.reset_at);
      if (Number.isFinite(reset) && reset > Date.now()) return reset;
      return Date.now() + 60 * 60 * 1000;
    }
  } catch {
    // Not JSON: not a quota response.
  }
  return null;
}

/** For tests: clears the shared cache and quota pause. */
export function resetSoldCompsStateForTests() {
  sharedCache.clear();
  sharedInFlight.clear();
  quotaPausedUntil = 0;
  compsApiPausedUntil = 0;
}

type SoldItemsOptions = {
  count?: number;
  page?: number;
  offset?: number;
  ebaySite?: string;
  sortOrder?: string;
  itemCondition?: string;
  /** Only sales on or after this day are needed (CompsAPI uses it as a date window). */
  soldSince?: Date | string | null;
};

export class SoldCompsService {
  private readonly baseUrl = "https://api.sold-comps.com/v1";

  constructor(private readonly env: Env) {}

  private readonly cache = sharedCache;
  private readonly inFlight = sharedInFlight;

  async getSoldItems(keyword: string, options?: SoldItemsOptions): Promise<SoldCompsResponse> {
    if (!this.env.COMPSAPI_KEY && !this.env.SOLD_COMPS_KEY) {
      throw new Error("Neither COMPSAPI_KEY nor SOLD_COMPS_KEY is configured");
    }

    const cacheKey = `${keyword}:${JSON.stringify(options || {})}`;
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }

    if (this.inFlight.has(cacheKey)) {
      return this.inFlight.get(cacheKey)!;
    }

    const promise = this.fetchFromProviders(keyword, options)
      .then((data) => {
        rememberResult(cacheKey, data);
        return data;
      })
      .finally(() => {
        this.inFlight.delete(cacheKey);
      });

    this.inFlight.set(cacheKey, promise);
    return promise;
  }

  /** CompsAPI first, then sold-comps.com; throws only when every configured provider failed. */
  private async fetchFromProviders(keyword: string, options?: SoldItemsOptions): Promise<SoldCompsResponse> {
    const failures: string[] = [];

    if (this.env.COMPSAPI_KEY) {
      if (Date.now() < compsApiPausedUntil) {
        failures.push(`CompsAPI paused until ${new Date(compsApiPausedUntil).toISOString()}`);
      } else {
        try {
          return await this.fetchFromCompsApi(this.env.COMPSAPI_KEY, keyword, options);
        } catch (err: any) {
          failures.push(err.message);
          if (this.env.SOLD_COMPS_KEY) {
            console.warn(`[SoldCompsService] ${err.message}; falling back to sold-comps.com`);
          }
        }
      }
    }

    if (this.env.SOLD_COMPS_KEY) {
      if (Date.now() < quotaPausedUntil) {
        failures.push(
          `SoldComps monthly quota used up; paused until ${new Date(quotaPausedUntil).toISOString()}`,
        );
      } else {
        try {
          return await this.fetchFromSoldComps(this.env.SOLD_COMPS_KEY, keyword, options);
        } catch (err: any) {
          failures.push(err.message);
        }
      }
    }

    throw new Error(failures.join("; "));
  }

  private async fetchFromCompsApi(
    apiKey: string,
    keyword: string,
    options?: SoldItemsOptions,
  ): Promise<SoldCompsResponse> {
    const size = Math.min(240, Math.max(10, options?.count ?? 240));
    const page = options?.page && options.page > 1 ? options.page : 1;
    const url = new URL(`${COMPSAPI_BASE_URL}/sold`);
    url.searchParams.set("q", keyword.slice(0, 300));
    url.searchParams.set("size", String(size));
    if (page > 1) url.searchParams.set("page", String(page));
    const site = COMPSAPI_SITES[options?.ebaySite ?? "ebay.com"];
    if (site) url.searchParams.set("site", site);
    const condition = options?.itemCondition?.toLowerCase();
    if (condition && COMPSAPI_CONDITIONS.has(condition)) url.searchParams.set("condition", condition);
    if (options?.soldSince) {
      const since = new Date(options.soldSince);
      const oldest = Date.now() - (COMPSAPI_MAX_HISTORY_DAYS - 1) * 24 * 60 * 60 * 1000;
      if (Number.isFinite(since.getTime()) && since.getTime() > oldest) {
        url.searchParams.set("start", since.toISOString().slice(0, 10));
      }
    }

    const res = await fetch(url.toString(), {
      headers: {
        "X-API-Key": apiKey,
        "User-Agent": "rsl-cards-backend/1.0",
        Accept: "application/json",
      },
    });
    const text = await res.text();

    if (!res.ok) {
      if (res.status === 429) {
        if (/quota/i.test(text)) {
          compsApiPausedUntil = nextUtcMonthStart();
          console.warn(
            `[SoldCompsService] CompsAPI monthly quota used up; skipping it until ${new Date(compsApiPausedUntil).toISOString()}`,
          );
        } else {
          const retryAfter = Number(res.headers.get("Retry-After"));
          compsApiPausedUntil = Date.now() + (Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 60) * 1000;
        }
      } else if (res.status === 401 || res.status === 403) {
        // A bad or revoked key: don't send every lookup to it for the next hour.
        compsApiPausedUntil = Date.now() + 60 * 60 * 1000;
      }
      throw new Error(`CompsAPI failed (${res.status}): ${text.slice(0, 300)}`);
    }

    let body: any;
    try {
      body = JSON.parse(text);
    } catch {
      throw new Error(`CompsAPI returned non-JSON: ${text.slice(0, 200)}`);
    }
    if (body?.ok === false) {
      throw new Error(`CompsAPI error: ${body.error ?? "unknown"}`);
    }

    const rows: any[] = Array.isArray(body?.items) ? body.items : [];
    const items = rows
      .map(compsApiRowToItem)
      .filter((item): item is SoldCompsItem => item !== null)
      .sort(newestFirst);
    const hasNextPage = body?.next_page === true;

    return {
      keyword,
      // CompsAPI gives no total; this is a lower bound that keeps paging going while next_page is set.
      totalItems: (page - 1) * size + rows.length + (hasNextPage ? 1 : 0),
      hasNextPage,
      items,
      provider: "compsapi",
    };
  }

  private async fetchFromSoldComps(
    apiKey: string,
    keyword: string,
    options?: SoldItemsOptions,
  ): Promise<SoldCompsResponse> {
    const url = new URL(`${this.baseUrl}/scrape`);
    url.searchParams.set("keyword", keyword);
    url.searchParams.set("count", String(options?.count ?? 240));
    if (options?.page) {
      url.searchParams.set("page", String(options.page));
    }
    if (options?.offset) {
      url.searchParams.set("offset", String(options.offset));
    }
    url.searchParams.set("ebaySite", options?.ebaySite ?? "ebay.com");
    url.searchParams.set("sortOrder", options?.sortOrder ?? "endedRecently");
    url.searchParams.set("itemCondition", options?.itemCondition ?? "any");

    const res = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) {
        const reset = quotaResetTime(text);
        if (reset) {
          quotaPausedUntil = reset;
          console.warn(`[SoldCompsService] Monthly quota used up; pausing lookups until ${new Date(reset).toISOString()}`);
        }
      }
      throw new Error(`SoldComps API failed (${res.status}): ${text}`);
    }

    const data = (await res.json()) as SoldCompsResponse;
    return { ...data, provider: "sold-comps" };
  }

  /**
   * Fetches pages for a keyword query up to maxPages (default: 10 pages).
   * Supports incremental/delta fetching using `minSoldAt`: stops fetching as soon
   * as an item's sold date is <= minSoldAt (previously stored in DB).
   */
  async getAllPagesSoldItems(
    keyword: string,
    options?: {
      countPerPage?: number;
      maxPages?: number;
      minSoldAt?: Date | string | null;
      ebaySite?: string;
      sortOrder?: string;
      itemCondition?: string;
    }
  ): Promise<SoldCompsResponse> {
    const maxPages = options?.maxPages ?? (options?.minSoldAt ? DELTA_FETCH_MAX_PAGES : INITIAL_FETCH_MAX_PAGES);
    const count = options?.countPerPage ?? 240;
    const minTimestamp = options?.minSoldAt ? new Date(options.minSoldAt).getTime() : null;

    let currentPage = 1;
    let accumulatedItems: SoldCompsItem[] = [];
    const seenIds = new Set<string>();

    let firstPageResponse: SoldCompsResponse | null = null;
    let hasNextPage = true;
    let reachedAlreadyFetchedPoint = false;

    while (hasNextPage && currentPage <= maxPages && !reachedAlreadyFetchedPoint) {
      try {
        const resp = await this.getSoldItems(keyword, {
          count,
          page: currentPage,
          ebaySite: options?.ebaySite,
          sortOrder: options?.sortOrder ?? "endedRecently",
          itemCondition: options?.itemCondition,
          soldSince: options?.minSoldAt ?? null,
        });
        // sold-comps.com pages run newest-first, so the first already-stored sale means every
        // later one is stored too. CompsAPI makes no such promise (its date window does the
        // filtering), so older rows there are skipped one by one instead.
        const newestFirstPages = resp.provider !== "compsapi";

        if (!firstPageResponse) {
          firstPageResponse = resp;
        }

        const newItems = resp.items || [];
        if (newItems.length === 0) {
          break;
        }

        let addedCount = 0;
        for (const item of newItems) {
          if (minTimestamp && item.endedAt) {
            const itemTime = new Date(item.endedAt).getTime();
            // If item was sold at or before minSoldAt (our latest DB record timestamp), stop fetching!
            if (itemTime <= minTimestamp) {
              if (!newestFirstPages) continue;
              console.log(
                `[SoldCompsService] ⏱️ Reached previously stored sold record (${item.endedAt} <= ${options?.minSoldAt}). Stopping delta fetch on page ${currentPage}.`
              );
              reachedAlreadyFetchedPoint = true;
              break;
            }
          }

          const key = item.itemId || item.url || `${item.title}:${item.endedAt}`;
          if (!seenIds.has(key)) {
            seenIds.add(key);
            accumulatedItems.push(item);
            addedCount++;
          }
        }

        hasNextPage = resp.hasNextPage && addedCount > 0 && accumulatedItems.length < resp.totalItems;
        currentPage++;
      } catch (err: any) {
        console.warn(`[SoldCompsService] Page ${currentPage} fetch failed: ${err.message}`);
        break;
      }
    }

    // Callers treat items[0] as the latest sale.
    accumulatedItems.sort(newestFirst);
    const isCompsApi = firstPageResponse?.provider === "compsapi";

    return {
      keyword,
      totalItems: isCompsApi ? accumulatedItems.length : firstPageResponse?.totalItems || accumulatedItems.length,
      hasNextPage: false,
      items: accumulatedItems,
      provider: firstPageResponse?.provider,
    };
  }
}
