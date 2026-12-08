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
}

export class SoldCompsService {
  private readonly baseUrl = "https://api.sold-comps.com/v1";

  constructor(private readonly env: Env) {}

  private readonly cache = sharedCache;
  private readonly inFlight = sharedInFlight;

  async getSoldItems(
    keyword: string,
    options?: {
      count?: number;
      page?: number;
      offset?: number;
      ebaySite?: string;
      sortOrder?: string;
      itemCondition?: string;
    }
  ): Promise<SoldCompsResponse> {
    const apiKey = this.env.SOLD_COMPS_KEY;
    if (!apiKey) {
      throw new Error("SOLD_COMPS_KEY is not configured");
    }

    const cacheKey = `${keyword}:${JSON.stringify(options || {})}`;
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }

    if (Date.now() < quotaPausedUntil) {
      throw new Error(
        `SoldComps monthly quota used up; paused until ${new Date(quotaPausedUntil).toISOString()}`,
      );
    }

    if (this.inFlight.has(cacheKey)) {
      return this.inFlight.get(cacheKey)!;
    }

    const promise = (async () => {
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
      rememberResult(cacheKey, data);
      return data;
    })().finally(() => {
      this.inFlight.delete(cacheKey);
    });

    this.inFlight.set(cacheKey, promise);
    return promise;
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
        });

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

    return {
      keyword,
      totalItems: firstPageResponse?.totalItems || accumulatedItems.length,
      hasNextPage: false,
      items: accumulatedItems,
    };
  }
}
