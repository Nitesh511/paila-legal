import * as Haptics from 'expo-haptics';

import { useFeedbackSettings } from './settings';

/** Vibration helpers (PDF section 14.3). All calls are fire-and-forget and never throw. */
const run = (fn: () => Promise<void>) => {
  if (!useFeedbackSettings.getState().hapticsOn) return;
  fn().catch(() => {});
};

export const haptics = {
  /** Selection tick: each ruler step, wheel value, chip change. */
  tick: () => run(() => Haptics.selectionAsync()),
  /** Light impact: normal button press. */
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Medium impact: important actions (Start walk, add water). */
  press: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  /** Goal reached, plan saved. */
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** Unsafe pace, unsynced data. */
  warning: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  /** Wrong input, failed sync. */
  error: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
