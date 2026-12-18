import { router } from 'expo-router';

import { getActiveGoal, getProfile, recentWeights } from '@/lib/db';
import { dayRange, dayKey } from '@/lib/time';

import { useOnboarding } from './draft';

const WEEK_MS = 7 * 86_400_000;

/** Whole years between a 'YYYY-MM-DD' birth date and today. */
function ageFrom(birthDate: string | null | undefined): number | null {
  if (!birthDate) return null;
  const [y, m, d] = birthDate.split('-').map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  return age;
}

/**
 * "Edit my plan" from Profile: fills the onboarding answers from the saved profile, goal and latest
 * weight, then walks through the same questions. The plan screen saves a new goal (old goals stay
 * as history) and opens Home again.
 */
export function startEditPlan() {
  const p = getProfile();
  const g = getActiveGoal();
  const latestKg = recentWeights(1)[0]?.weightKg;
  const weeksLeft = g ? Math.round((dayRange(g.targetDate)[0] - dayRange(dayKey())[0]) / WEEK_MS) : 12;
  useOnboarding.getState().set({
    sex: p?.sex === 'male' || p?.sex === 'female' ? p.sex : null,
    age: Math.min(100, Math.max(13, ageFrom(p?.birthDate) ?? 25)),
    heightCm: p?.heightCm ?? 170,
    weightKg: latestKg ?? g?.startWeightKg ?? 70,
    targetKg: g?.targetWeightKg ?? null,
    weeks: weeksLeft >= 2 ? Math.min(104, weeksLeft) : 12,
    activity: p?.activityLevel ?? null,
  });
  router.push('/onboarding');
}

export { ageFrom };
