/**
 * Safe weekly pace (PDF section 5): lose 0.25–1.0 kg/week, gain at most 0.5 kg/week.
 * Step 7 builds the full plan engine on top of this.
 */
export const MAX_LOSS_PER_WEEK = 1.0;
export const MAX_GAIN_PER_WEEK = 0.5;
/** Pace we suggest when the chosen one is too fast. */
export const SUGGESTED_LOSS_PER_WEEK = 0.75;
export const SUGGESTED_GAIN_PER_WEEK = 0.35;

export type Pace = {
  direction: 'lose' | 'gain' | 'maintain';
  /** kg per week, always positive. */
  perWeek: number;
  safe: boolean;
  /** Weeks needed for a comfortable pace (shown as "Use a safe date"). */
  suggestedWeeks: number;
};

export function paceFor(weightKg: number, targetKg: number, weeks: number): Pace {
  const diff = targetKg - weightKg;
  if (Math.abs(diff) < 0.5) return { direction: 'maintain', perWeek: 0, safe: true, suggestedWeeks: weeks };
  const direction = diff < 0 ? 'lose' : 'gain';
  const perWeek = Math.abs(diff) / Math.max(1, weeks);
  const max = direction === 'lose' ? MAX_LOSS_PER_WEEK : MAX_GAIN_PER_WEEK;
  const comfy = direction === 'lose' ? SUGGESTED_LOSS_PER_WEEK : SUGGESTED_GAIN_PER_WEEK;
  return { direction, perWeek, safe: perWeek <= max + 1e-9, suggestedWeeks: Math.ceil(Math.abs(diff) / comfy) };
}

/** BMI = kg / m² (PDF section 5). */
export const bmi = (weightKg: number, heightCm: number) => weightKg / (heightCm / 100) ** 2;
