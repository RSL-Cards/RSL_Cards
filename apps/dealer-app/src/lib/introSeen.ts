import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Remembers whether this device has shown the first-run intro slides, so they
 * appear once for a new user and never again after "Get started" or "Sign in".
 */
const KEY = "rsl.intro.seen.v1";

export async function hasSeenIntro(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === "1";
  } catch {
    // If storage is unavailable, skip the intro rather than block sign-in.
    return true;
  }
}

export async function markIntroSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, "1");
  } catch {
    // Not fatal: the worst case is seeing the intro again next launch.
  }
}
