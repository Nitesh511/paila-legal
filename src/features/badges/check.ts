import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { streaks } from '@/features/progress/stats';
import { haptics, playSound } from '@/lib/feedback';
import { awardAchievements, bestWaterDay, getActiveGoal, recentWeights, stepsBetween, walkTotals } from '@/lib/db';
import { track } from '@/lib/telemetry';
import { dayKey } from '@/lib/time';

import { qualifyingBadges, type BadgeStats } from './rules';

/** Numbers for the badge rules, from SQLite. */
export function badgeStats(today = dayKey()): BadgeStats {
  const goal = getActiveGoal();
  const w = walkTotals();
  const steps = stepsBetween('0000-01-01', today);
  const latestKg = recentWeights(1)[0]?.weightKg;
  return {
    walks: w.walks,
    longestWalkM: w.longestM,
    totalWalkM: w.totalM,
    bestDaySteps: Math.max(0, ...Object.values(steps)),
    bestStreak: streaks(steps, goal?.dailySteps ?? 8000, today).best,
    bestDayWaterMl: bestWaterDay(),
    waterGoalMl: goal?.dailyWaterMl ?? null,
    weight: goal && latestKg != null ? { startKg: goal.startWeightKg, targetKg: goal.targetWeightKg, latestKg } : null,
  };
}

/** Badges earned on this phone and not celebrated yet (the sheet in the tabs layout shows them). */
export const useNewBadges = create<{ codes: string[] }>(() => ({ codes: [] }));

/** Awards any badge the data now qualifies for. Returns the new codes. */
export function checkBadges(): string[] {
  const fresh = awardAchievements(qualifyingBadges(badgeStats()));
  if (fresh.length) {
    useNewBadges.setState((s) => ({ codes: [...s.codes, ...fresh] }));
    playSound('success');
    haptics.success();
    for (const code of fresh) track('badge_earned', { code });
  }
  return fresh;
}

const WATCHED = new Set(['activities', 'daily_steps', 'water_logs', 'weight_logs', 'goals']);

/** Mount once (tabs layout): checks on start, on resume and 2 s after relevant data changes. */
export function useBadgeSync() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = (ms = 2000) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          checkBadges();
        } catch {}
      }, ms);
    };
    soon(1500);
    const db = addDatabaseChangeListener((e) => {
      if (WATCHED.has(e.tableName)) soon();
    });
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') soon(1000);
    });
    return () => {
      clearTimeout(timer);
      db.remove();
      app.remove();
    };
  }, []);
}
