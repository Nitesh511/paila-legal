import { MAX_GAIN_PER_WEEK, MAX_LOSS_PER_WEEK } from './pace';

/**
 * Plan engine (PDF section 5). Pure functions: no React, no database, easy to test.
 * Not medical advice – the reveal screen says so.
 */

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

export type PlanInput = {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  targetKg: number;
  weeks: number;
  activity: ActivityLevel;
};

export type BmiCategory = 'underweight' | 'normal' | 'overweight' | 'obese';

export type Plan = {
  bmi: number;
  bmiCategory: BmiCategory;
  bmr: number;
  tdee: number;
  direction: 'lose' | 'gain' | 'maintain';
  /** Target actually used (may differ from the wish, e.g. no weight loss when underweight). */
  targetKg: number;
  /** kg per week, positive. */
  weeklyRateKg: number;
  weeks: number;
  /** 'YYYY-MM-DD' */
  targetDate: string;
  /** Daily calorie change vs TDEE (negative = deficit). */
  dailyAdjustKcal: number;
  dailyKcal: number;
  dailyWaterMl: number;
  waterGlasses: number;
  dailySteps: number;
  /** The plan differs from what the user picked; reasons explain why. */
  adjusted: boolean;
  notes: string[];
  /** Show "please talk to a doctor" (PDF section 5 health disclaimer). */
  seeDoctor: boolean;
};

export const ACTIVITY_FACTOR: Record<ActivityLevel, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
export const STEP_GOAL: Record<ActivityLevel, number> = { sedentary: 6000, light: 7000, moderate: 8000, active: 10000 };
export const KCAL_PER_KG = 7700;
export const MIN_KCAL: Record<Sex, number> = { female: 1200, male: 1500 };
export const GLASS_ML = 250;
/** Under 18 and BMI ≥ 40 get a gentler maximum pace. */
const GENTLE_MAX_PER_WEEK = 0.5;

export const bmiOf = (weightKg: number, heightCm: number) => weightKg / (heightCm / 100) ** 2;

export function bmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) return 'underweight';
  if (bmi < 25) return 'normal';
  if (bmi < 30) return 'overweight';
  return 'obese';
}

/** Mifflin-St Jeor. W kg, H cm, A years. */
export function bmrOf(sex: Sex, weightKg: number, heightCm: number, age: number) {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}

/** About 35 ml per kg, rounded to whole 250 ml glasses, kept between 1.5 and 4 litres. */
export function waterTargetMl(weightKg: number) {
  return Math.min(16, Math.max(6, Math.round((35 * weightKg) / GLASS_ML))) * GLASS_ML;
}

function addWeeks(from: Date, weeks: number) {
  const d = new Date(from);
  d.setDate(d.getDate() + Math.round(weeks * 7));
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function buildPlan(input: PlanInput, today: Date = new Date()): Plan {
  const { sex, age, heightCm, weightKg, activity } = input;
  const notes: string[] = [];
  let adjusted = false;

  const bmi = bmiOf(weightKg, heightCm);
  const category = bmiCategory(bmi);
  const bmr = bmrOf(sex, weightKg, heightCm, age);
  const tdee = bmr * ACTIVITY_FACTOR[activity];
  const seeDoctor = age < 18 || bmi < 18.5 || bmi >= 40;

  // 1. Which way, and towards what?
  let targetKg = input.targetKg;
  let direction: Plan['direction'] = Math.abs(targetKg - weightKg) < 0.5 ? 'maintain' : targetKg < weightKg ? 'lose' : 'gain';
  if (direction === 'lose' && category === 'underweight') {
    direction = 'maintain';
    targetKg = weightKg;
    adjusted = true;
    notes.push('Your BMI is already below the healthy range, so we will not plan any weight loss. Your plan focuses on staying strong and healthy.');
  }
  if (direction === 'maintain') targetKg = weightKg;

  // 2. Weekly pace, capped for safety.
  const diff = Math.abs(targetKg - weightKg);
  let weeks = Math.max(1, Math.round(input.weeks));
  let rate = direction === 'maintain' ? 0 : diff / weeks;
  const gentle = age < 18 || bmi >= 40;
  const cap = direction === 'gain' ? MAX_GAIN_PER_WEEK : gentle ? GENTLE_MAX_PER_WEEK : MAX_LOSS_PER_WEEK;
  let paceNote = -1; // index of the "goal date moves" note, replaced if the calorie floor moves it again
  if (rate > cap + 1e-9) {
    rate = cap;
    weeks = Math.ceil(diff / rate);
    adjusted = true;
    paceNote = notes.length;
    notes.push(
      gentle && direction === 'lose'
        ? `To keep it gentle we set ${cap} kg a week, so your goal date moves to week ${weeks}.`
        : `${direction === 'lose' ? 'Losing' : 'Gaining'} more than ${cap} kg a week is not safe, so your goal date moves to week ${weeks}.`,
    );
  }

  // 3. Calories: 1 kg ≈ 7,700 kcal; never below the minimum.
  let dailyAdjust = direction === 'maintain' ? 0 : ((direction === 'lose' ? -1 : 1) * rate * KCAL_PER_KG) / 7;
  let dailyKcal = tdee + dailyAdjust;
  const floor = MIN_KCAL[sex];
  if (direction === 'lose' && dailyKcal < floor) {
    dailyKcal = floor; // the minimum always wins, even if it is above TDEE
    dailyAdjust = floor - tdee;
    const newRate = Math.max(0, ((tdee - floor) * 7) / KCAL_PER_KG);
    if (newRate < 0.05) {
      direction = 'maintain';
      rate = 0;
      weeks = Math.max(weeks, 4);
      targetKg = weightKg;
      if (paceNote >= 0) notes.splice(paceNote, 1);
      notes.push(`Eating less than ${floor} kcal a day is not safe, so your plan keeps your weight steady. More steps and activity will help you move towards your goal.`);
    } else {
      rate = newRate;
      weeks = Math.ceil(diff / rate);
      const msg = `For a safe pace we never go below ${floor} kcal a day, so your goal date moves to week ${weeks}.`;
      if (paceNote >= 0) notes[paceNote] = msg;
      else notes.push(msg);
    }
    adjusted = true;
  }

  if (age < 18) notes.push('You are under 18. Please talk to a parent or doctor before changing how you eat.');
  if (bmi >= 40) notes.push('With a BMI of 40 or more, please check your plan with a doctor.');

  const dailyWaterMl = waterTargetMl(weightKg);
  return {
    bmi,
    bmiCategory: category,
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    direction,
    targetKg: Math.round(targetKg * 10) / 10,
    weeklyRateKg: Math.round(rate * 100) / 100,
    weeks,
    targetDate: addWeeks(today, weeks),
    dailyAdjustKcal: Math.round(dailyAdjust),
    dailyKcal: Math.round(dailyKcal / 10) * 10,
    dailyWaterMl,
    waterGlasses: dailyWaterMl / GLASS_ML,
    dailySteps: STEP_GOAL[activity],
    adjusted,
    notes,
    seeDoctor,
  };
}
