import AsyncStorage from "@react-native-async-storage/async-storage";
import * as StoreReview from "expo-store-review";

/**
 * Asks for an App Store / Play Store rating after the dealer has had real wins
 * with the app, and only at a natural pause (a finished sale or purchase), never
 * in the middle of a scan or a deal.
 *
 * Successful scans and completed deals both count as "good moments". The prompt
 * is requested once enough have built up and the cooldown has passed. Apple and
 * Google still decide whether the dialog actually appears (Apple shows it at most
 * 3 times a year), so this only asks; it never forces it.
 */

const STATS_KEY = "@rsl_review_prompt_stats";

/** Good moments needed before the first request. */
const MIN_COMPLETED_DEALS = 3;
const MIN_SUCCESSFUL_SCANS = 5;
/** Wait this long between requests. */
const COOLDOWN_MS = 120 * 24 * 60 * 60 * 1000;

type ReviewStats = {
  scans: number;
  deals: number;
  lastRequestedAt: number | null;
};

const EMPTY_STATS: ReviewStats = { scans: 0, deals: 0, lastRequestedAt: null };

async function readStats(): Promise<ReviewStats> {
  try {
    const raw = await AsyncStorage.getItem(STATS_KEY);
    return raw ? { ...EMPTY_STATS, ...JSON.parse(raw) } : { ...EMPTY_STATS };
  } catch {
    return { ...EMPTY_STATS };
  }
}

async function writeStats(stats: ReviewStats): Promise<void> {
  try {
    await AsyncStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Losing a count is harmless; never let this break a scan or a deal.
  }
}

/** Call when a card scan identifies a card. Never shows the prompt itself. */
export async function recordSuccessfulScan(): Promise<void> {
  const stats = await readStats();
  await writeStats({ ...stats, scans: stats.scans + 1 });
}

/**
 * Call when a sale or purchase has been recorded, at a moment when the dealer
 * is no longer mid-task. Counts the deal and requests a review if eligible.
 */
export async function recordCompletedDealAndMaybeAskForReview(): Promise<void> {
  const stats = await readStats();
  const updated: ReviewStats = { ...stats, deals: stats.deals + 1 };

  const enoughWins =
    updated.deals >= MIN_COMPLETED_DEALS || updated.scans >= MIN_SUCCESSFUL_SCANS;
  const cooledDown =
    updated.lastRequestedAt === null ||
    Date.now() - updated.lastRequestedAt >= COOLDOWN_MS;

  if (!enoughWins || !cooledDown) {
    await writeStats(updated);
    return;
  }

  try {
    if (await StoreReview.isAvailableAsync()) {
      await StoreReview.requestReview();
      updated.lastRequestedAt = Date.now();
    }
  } catch (err) {
    console.log("[REVIEW PROMPT] request failed:", err);
  }

  await writeStats(updated);
}
