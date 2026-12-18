import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import Storage from 'expo-sqlite/kv-store';
import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { getActiveGoal, getDaySummary } from '@/lib/db';
import { addDays, dayKey } from '@/lib/time';
import { fmtWater, useUnits } from '@/lib/units';

/**
 * Local reminders (PDF 4.G): water, an evening step nudge and a weekly weigh-in. Scheduled on the
 * phone, no server, work offline.
 *
 * Water and steps are scheduled as single notifications for the next few days instead of one
 * repeating trigger, so today's remaining ones can be dropped once the goal is reached and today's
 * text can show real progress. They are rebuilt on app start, on resume, after settings change and
 * (debounced) after water or step data changes. If the app is not opened for DAYS_AHEAD days they
 * stop, which is the polite thing to do. The weigh-in is one weekly repeating trigger.
 */

export type ReminderSettings = {
  water: { on: boolean; everyHours: number; fromHour: number; toHour: number };
  steps: { on: boolean; hour: number };
  /** weekday: 1 = Sunday … 7 = Saturday (expo-notifications convention). */
  weighIn: { on: boolean; weekday: number; hour: number };
};

export const DEFAULT_REMINDERS: ReminderSettings = {
  water: { on: false, everyHours: 2, fromHour: 9, toHour: 21 },
  steps: { on: false, hour: 18 },
  weighIn: { on: false, weekday: 2, hour: 8 },
};

export const useReminders = create<ReminderSettings>()(persist(() => DEFAULT_REMINDERS, { name: 'reminders', storage: createJSONStorage(() => Storage) }));

const DAYS_AHEAD = 4; // iOS keeps at most 64 pending: 4 × (7 water + 1 steps) + 1 weekly = 33
const PREFIX = 'healthy-';
const CHANNEL = 'reminders';

/** Show reminders while the app is open too (quietly), and create the Android channel. Call once at start. */
export function initNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Reminders',
      description: 'Water, walk and weigh-in reminders you turned on',
      importance: AndroidImportance.DEFAULT,
    }).catch(() => {});
  }
}

export type PermissionResult = 'granted' | 'denied' | 'blocked';

/** Asks once; afterwards the user has to allow notifications in Settings ('blocked'). */
export async function ensureNotificationPermission(): Promise<PermissionResult> {
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return 'granted';
  if (!now.canAskAgain) return 'blocked';
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted ? 'granted' : asked.canAskAgain ? 'denied' : 'blocked';
}

export const openNotificationSettings = () => Linking.openSettings();

/** Turn one reminder on or off (asks for permission when turning on). Returns false if not allowed. */
export async function setReminder<K extends keyof ReminderSettings>(kind: K, patch: Partial<ReminderSettings[K]>): Promise<PermissionResult> {
  if (patch.on) {
    const p = await ensureNotificationPermission();
    if (p !== 'granted') return p;
  }
  const s = useReminders.getState();
  useReminders.setState({ [kind]: { ...s[kind], ...patch } } as Partial<ReminderSettings>); // useReminderSync reschedules
  return 'granted';
}

const at = (day: string, hour: number) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hour, 0, 0, 0); // local time, safe across daylight saving
};

const WATER_LINES = ['Time for a glass of water 💧', 'Water break! 💧', 'A glass of water now? 💧', 'Stay fresh: drink some water 💧'];

let queue: Promise<void> = Promise.resolve();

/** Cancels our pending reminders and schedules them again from the current settings and data. */
export function rescheduleReminders(): Promise<void> {
  queue = queue.then(doReschedule).catch(() => {}); // one at a time, in order
  return queue;
}

async function doReschedule() {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(pending.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));

  const r = useReminders.getState();
  if (!r.water.on && !r.steps.on && !r.weighIn.on) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;

  const today = dayKey();
  const goal = getActiveGoal();
  const s = getDaySummary(today);
  const units = useUnits.getState().units;
  const waterGoal = goal?.dailyWaterMl ?? 2000;
  const stepGoal = goal?.dailySteps ?? 8000;
  const now = Date.now() + 60_000;
  const jobs: Promise<string>[] = [];
  const schedule = (id: string, date: Date, title: string, body: string) => {
    if (date.getTime() <= now) return;
    jobs.push(
      Notifications.scheduleNotificationAsync({
        identifier: PREFIX + id,
        content: { title, body, data: { kind: id.split('-')[0] } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
      }),
    );
  };

  for (let i = 0; i < DAYS_AHEAD; i++) {
    const day = addDays(today, i);
    if (r.water.on && !(i === 0 && s.waterMl >= waterGoal)) {
      let n = 0;
      for (let h = r.water.fromHour; h <= r.water.toHour; h += r.water.everyHours) {
        const body = i === 0 ? `${fmtWater(s.waterMl, units)} of ${fmtWater(waterGoal, units)} so far today.` : `Your goal is ${fmtWater(waterGoal, units)} today.`;
        schedule(`water-${day}-${h}`, at(day, h), WATER_LINES[n++ % WATER_LINES.length], body);
      }
    }
    if (r.steps.on && !(i === 0 && s.steps >= stepGoal)) {
      const left = Math.max(0, stepGoal - (i === 0 ? s.steps : 0));
      const body =
        i === 0 && s.steps > 0
          ? `${left.toLocaleString()} steps to your goal. A 15-minute walk is about 1,500 steps.`
          : `A short walk now gets you closer to ${stepGoal.toLocaleString()} steps.`;
      schedule(`steps-${day}`, at(day, r.steps.hour), 'Time for an evening walk? 🚶', body);
    }
  }

  if (r.weighIn.on) {
    jobs.push(
      Notifications.scheduleNotificationAsync({
        identifier: PREFIX + 'weighin',
        content: { title: 'Weekly weigh-in ⚖️', body: 'Step on the scale before breakfast and log it. It keeps your trend accurate.', data: { kind: 'weighin' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: r.weighIn.weekday, hour: r.weighIn.hour, minute: 0, channelId: CHANNEL },
      }),
    );
  }
  await Promise.all(jobs);
}

/** Cancels every reminder (delete my data). */
export function cancelAllReminders(): Promise<void> {
  // Through the same queue, so a reschedule already running cannot add reminders back afterwards
  queue = queue.then(() => Notifications.cancelAllScheduledNotificationsAsync()).catch(() => {});
  return queue;
}

/**
 * Mount once (tabs layout). Keeps the schedule fresh: on start, when the app comes back, when the
 * settings or units change, and 3 s after water / step / goal data changes. No re-renders.
 */
export function useReminderSync() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = (ms = 3000) => {
      clearTimeout(timer);
      timer = setTimeout(rescheduleReminders, ms);
    };
    soon(500);
    const app = AppState.addEventListener('change', (st) => st === 'active' && soon(500));
    const db = addDatabaseChangeListener((e) => {
      if (e.tableName === 'water_logs' || e.tableName === 'daily_steps' || e.tableName === 'goals') soon();
    });
    const settings = useReminders.subscribe(() => soon(300));
    const units = useUnits.subscribe(() => soon());
    return () => {
      clearTimeout(timer);
      app.remove();
      db.remove();
      settings();
      units();
    };
  }, []);
}
