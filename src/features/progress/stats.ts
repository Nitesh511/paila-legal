import { addDays, dayDate } from '@/lib/time';

/** Pure maths for the Progress tab (no database, no React), so it can be checked on its own. */

export type StepMap = Record<string, number>;

/** `n` day keys ending with `today`, oldest first. */
export function lastDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
}

/**
 * Step-goal streaks. A day counts when its steps reach the goal.
 * Today not reached yet does not break the streak: it runs up to yesterday until midnight.
 */
export function streaks(steps: StepMap, goal: number, today: string) {
  const hit = (d: string) => (steps[d] ?? 0) >= goal && goal > 0;
  const todayDone = hit(today);
  let current = 0;
  for (let d = todayDone ? today : addDays(today, -1); hit(d); d = addDays(d, -1)) current++;

  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of Object.keys(steps).sort()) {
    if (d > today || !hit(d)) {
      run = 0;
      prev = '';
      continue;
    }
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    prev = d;
    best = Math.max(best, run);
  }
  return { current, best: Math.max(best, current), todayDone };
}

export type StepRange = 'week' | 'month' | 'year';
export type Bar = { key: string; label: string; value: number; current: boolean; hasData: boolean };

const weekday = (d: string) => dayDate(d).toLocaleDateString(undefined, { weekday: 'narrow' });
const monthShort = (d: Date) => d.toLocaleDateString(undefined, { month: 'narrow' });

/**
 * Bars for the steps chart: week = 7 daily bars, month = 30 daily bars,
 * year = 12 monthly bars of the average day. Averages only count days that have data,
 * so days before the app was installed do not drag them down.
 */
export function stepBars(steps: StepMap, today: string, range: StepRange) {
  let bars: Bar[];
  if (range === 'year') {
    const t = dayDate(today);
    bars = Array.from({ length: 12 }, (_, i) => {
      const first = new Date(t.getFullYear(), t.getMonth() - 11 + i, 1, 12);
      const prefix = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}-`;
      let sum = 0;
      let n = 0;
      for (const [d, v] of Object.entries(steps)) {
        if (d.startsWith(prefix) && d <= today) {
          sum += v;
          n++;
        }
      }
      return { key: prefix, label: monthShort(first), value: n ? Math.round(sum / n) : 0, current: i === 11, hasData: n > 0 };
    });
  } else {
    const days = lastDays(today, range === 'week' ? 7 : 30);
    bars = days.map((d, i) => ({
      key: d,
      // month view labels every 7th day from today backwards, so today always has one
      label: range === 'week' ? weekday(d) : (days.length - 1 - i) % 7 === 0 ? String(dayDate(d).getDate()) : '',
      value: steps[d] ?? 0,
      current: d === today,
      hasData: d in steps,
    }));
  }
  const withData = bars.filter((b) => b.hasData);
  const average = withData.length ? Math.round(withData.reduce((s, b) => s + b.value, 0) / withData.length) : 0;
  const total = range === 'year' ? null : bars.reduce((s, b) => s + b.value, 0);
  return { bars, average, total };
}

/** 0 = nothing, 1 = some, 2 = half the goal, 3 = almost, 4 = goal reached. */
export function heatLevel(steps: number | undefined, goal: number): 0 | 1 | 2 | 3 | 4 {
  if (!steps || goal <= 0) return 0;
  const p = steps / goal;
  if (p >= 1) return 4;
  if (p >= 0.75) return 3;
  if (p >= 0.4) return 2;
  return 1;
}

/** Streak calendar: `weeks` columns of Monday-first weeks, the last one holding today. Future days are null. */
export function calendarWeeks(today: string, weeks: number): (string | null)[][] {
  const dow = (dayDate(today).getDay() + 6) % 7; // Monday = 0
  const start = addDays(today, -dow - (weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(start, w * 7 + d);
      return day > today ? null : day;
    }),
  );
}

const DAY_MS = 86_400_000;

export type WeightPoint = { t: number; kg: number };

/**
 * Least-squares line through recent weights. Needs 2+ logs at least 3 days apart,
 * otherwise day-to-day water swings would make the trend meaningless.
 */
export function weightTrend(points: WeightPoint[], windowDays = 30) {
  if (points.length < 2) return null;
  const end = points[points.length - 1].t;
  const recent = points.filter((p) => p.t >= end - windowDays * DAY_MS);
  if (recent.length < 2 || recent[recent.length - 1].t - recent[0].t < 3 * DAY_MS) return null;
  const n = recent.length;
  const mx = recent.reduce((s, p) => s + p.t, 0) / n;
  const my = recent.reduce((s, p) => s + p.kg, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of recent) {
    num += (p.t - mx) * (p.kg - my);
    den += (p.t - mx) ** 2;
  }
  const slope = den ? num / den : 0; // kg per ms
  const at = (t: number) => my + slope * (t - mx);
  return { kgPerWeek: slope * 7 * DAY_MS, at, from: recent[0].t, to: end };
}

/**
 * When the trend line meets the target, or null if it is heading the other way,
 * is flat, or is more than two years out.
 */
export function projectedGoalTime(trend: NonNullable<ReturnType<typeof weightTrend>>, targetKg: number): number | null {
  const now = trend.at(trend.to);
  const gap = targetKg - now;
  if (Math.abs(gap) < 0.05) return trend.to;
  const perMs = trend.kgPerWeek / (7 * DAY_MS);
  if (perMs === 0 || Math.sign(perMs) !== Math.sign(gap)) return null;
  const t = trend.to + gap / perMs;
  return t - trend.to > 730 * DAY_MS ? null : t;
}
