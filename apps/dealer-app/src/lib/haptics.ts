import * as Haptics from "expo-haptics";

/**
 * Small wrappers so screens never crash or wait on haptics (web, simulators
 * and some Android devices have no vibration motor).
 *
 * - tap: selection changes, toggles, tab switches, chips
 * - press: primary buttons (BUY, SELL, confirm)
 * - success / warning / error: the outcome of an action
 */
const safe = (fn: () => Promise<void>) => {
  fn().catch(() => {});
};

export const haptics = {
  tap: () => safe(() => Haptics.selectionAsync()),
  press: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  heavy: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  success: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};

export type HapticKind = keyof typeof haptics | "none";
