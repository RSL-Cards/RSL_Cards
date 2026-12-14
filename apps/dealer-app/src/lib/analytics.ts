import { AppState, Platform } from "react-native";
import Constants from "expo-constants";
import { apiClient } from "./apiClient";
import { useAuthStore } from "../stores/authStore";

/**
 * Product analytics, sent to our own backend (POST /v1/events, stored in the
 * app_events table). A small, fixed set of events shows where new dealers stop
 * between signing up and logging deals. Nothing else is captured: no card
 * names, prices, emails or names. Events belong to the signed-in account.
 *
 * Development builds send nothing unless EXPO_PUBLIC_ANALYTICS_IN_DEV=1, so
 * testing doesn't mix into real numbers.
 */

/**
 * Outcomes only; the steps between them come from screen views (for example
 * /buy/scan, then /buy/comps once a card is identified, then /buy/confirm).
 * Keep names stable: queries depend on them.
 */
export type AnalyticsEvent =
  | "signed_up" // { method: "email" | "google" | "apple" }
  | "setup_completed" // finished onboarding, about to land on Home
  | "deal_saved" // { type: "buy" | "sell" | "trade", cards: number, offline? }
  | "expense_saved"
  | "show_started"
  | "show_closed"
  | "example_preview_seen" // brand-new dealer saw the Home examples
  | "practice_started" // tapped "Try a practice buy"
  | "practice_completed"; // reached the end of a practice buy (nothing saved)

type Props = Record<string, string | number | boolean | null>;
type QueuedEvent = { name: string; screen?: string; props?: Props; at: string };

const ENABLED = !__DEV__ || process.env.EXPO_PUBLIC_ANALYTICS_IN_DEV === "1";
const FLUSH_AT = 20; // send as soon as this many are waiting
const FLUSH_EVERY_MS = 15_000;
const MAX_QUEUED = 200; // oldest dropped beyond this (long offline stretch)

/** One id per app launch, so a session's screens can be read in order. */
const sessionId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const appVersion = Constants.expoConfig?.version ?? null;

let queue: QueuedEvent[] = [];
let flushing = false;
let lastScreen: string | null = null;

function enqueue(e: QueuedEvent) {
  if (!ENABLED) return;
  queue.push(e);
  if (queue.length > MAX_QUEUED) queue = queue.slice(-MAX_QUEUED);
  if (queue.length >= FLUSH_AT) void flush();
}

/**
 * Sends what's waiting. Events from before sign-in (intro, register) wait in
 * the queue and go out once the account exists, so the funnel starts at the
 * first screen. A failed send keeps the events for the next try.
 */
export async function flush() {
  if (!ENABLED || flushing || queue.length === 0) return;
  if (!useAuthStore.getState().isAuthenticated) return;
  flushing = true;
  const batch = queue.slice(0, FLUSH_AT);
  try {
    await apiClient.post("/v1/events", { sessionId, platform: Platform.OS, appVersion, events: batch });
    queue = queue.slice(batch.length);
  } catch {
    // Offline or server error: keep them and try again later.
  } finally {
    flushing = false;
  }
  if (queue.length >= FLUSH_AT) void flush();
}

export function track(event: AnalyticsEvent, props?: Props) {
  enqueue({ name: event, props, at: new Date().toISOString() });
}

export function trackScreen(path: string) {
  if (path === lastScreen) return;
  lastScreen = path;
  enqueue({ name: "screen", screen: path, at: new Date().toISOString() });
}

/** On sign-out: drop anything unsent so it can't be filed under the next account. */
export function resetAnalytics() {
  queue = [];
  lastScreen = null;
}

if (ENABLED) {
  setInterval(() => void flush(), FLUSH_EVERY_MS);
  // Launch counts as one open; after that, only a return from the background
  // does (iOS also reports "active" during launch, which would double it).
  let wasInBackground = false;
  AppState.addEventListener("change", (state) => {
    if (state === "active") {
      if (wasInBackground) enqueue({ name: "app_opened", at: new Date().toISOString() });
      wasInBackground = false;
    } else if (state === "background") {
      wasInBackground = true;
      void flush(); // send before iOS suspends us
    }
  });
  enqueue({ name: "app_opened", at: new Date().toISOString() });
}
