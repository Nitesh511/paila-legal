/**
 * Badges (PDF 8 Progress, codes like first_5k / streak_7 as in the achievements table). Pure: the
 * numbers come from check.ts, so the rules can be tested without a phone. Earned badges are rows
 * in `achievements` (synced like everything else) and are never taken away.
 */

export type BadgeTone = 'primary' | 'energy' | 'water' | 'weight' | 'warning';
export type BadgeIcon = 'footprints' | 'flag' | 'walker' | 'road' | 'lightning' | 'fire' | 'drop' | 'scales' | 'trophy';

export type Badge = { code: string; title: string; hint: string; icon: BadgeIcon; tone: BadgeTone };

export const BADGES: Badge[] = [
  { code: 'first_walk', title: 'First walk', hint: 'Save your first walk', icon: 'footprints', tone: 'primary' },
  { code: 'first_5k', title: 'First 5K', hint: 'Walk 5 km in one go', icon: 'flag', tone: 'primary' },
  { code: 'walks_10', title: 'Ten walks', hint: 'Save 10 walks', icon: 'walker', tone: 'primary' },
  { code: 'distance_42', title: 'Marathon, walked', hint: 'Walk 42.2 km in total', icon: 'road', tone: 'primary' },
  { code: 'steps_10k', title: '10K day', hint: 'Reach 10,000 steps in a day', icon: 'lightning', tone: 'energy' },
  { code: 'streak_3', title: '3-day streak', hint: 'Reach your step goal 3 days in a row', icon: 'fire', tone: 'energy' },
  { code: 'streak_7', title: 'Week on fire', hint: 'Reach your step goal 7 days in a row', icon: 'fire', tone: 'energy' },
  { code: 'streak_30', title: 'Month on fire', hint: 'Reach your step goal 30 days in a row', icon: 'fire', tone: 'warning' },
  { code: 'water_goal', title: 'Well watered', hint: 'Drink your daily water goal', icon: 'drop', tone: 'water' },
  { code: 'halfway', title: 'Halfway there', hint: 'Get halfway to your target weight', icon: 'scales', tone: 'weight' },
  { code: 'goal_weight', title: 'Target reached', hint: 'Reach your target weight', icon: 'trophy', tone: 'weight' },
];

export const badgeByCode = (code: string) => BADGES.find((b) => b.code === code);

export type BadgeStats = {
  walks: number;
  longestWalkM: number;
  totalWalkM: number;
  bestDaySteps: number;
  /** Longest run of days at or over the step goal. */
  bestStreak: number;
  bestDayWaterMl: number;
  waterGoalMl: number | null;
  weight: { startKg: number; targetKg: number; latestKg: number } | null;
};

/** Smallest change that counts as a weight goal (a "keep my weight" plan has no weight badges). */
const MIN_WEIGHT_GOAL_KG = 0.5;

/** Share of the way from start to target weight (0 = start, 1 = target; can go past 1). */
export function weightProgress(w: NonNullable<BadgeStats['weight']>): number | null {
  const span = w.startKg - w.targetKg;
  if (Math.abs(span) < MIN_WEIGHT_GOAL_KG) return null;
  return (w.startKg - w.latestKg) / span;
}

/** Every badge code the numbers qualify for. */
export function qualifyingBadges(s: BadgeStats): string[] {
  const out: string[] = [];
  if (s.walks >= 1) out.push('first_walk');
  if (s.longestWalkM >= 5000) out.push('first_5k');
  if (s.walks >= 10) out.push('walks_10');
  if (s.totalWalkM >= 42_195) out.push('distance_42');
  if (s.bestDaySteps >= 10_000) out.push('steps_10k');
  if (s.bestStreak >= 3) out.push('streak_3');
  if (s.bestStreak >= 7) out.push('streak_7');
  if (s.bestStreak >= 30) out.push('streak_30');
  if (s.waterGoalMl && s.bestDayWaterMl >= s.waterGoalMl) out.push('water_goal');
  const p = s.weight ? weightProgress(s.weight) : null;
  if (p != null && p >= 0.5) out.push('halfway');
  // within 50 g of the target counts (scales show one decimal)
  if (p != null && s.weight && (p >= 1 || Math.abs(s.weight.latestKg - s.weight.targetKg) <= 0.05)) out.push('goal_weight');
  return out;
}
