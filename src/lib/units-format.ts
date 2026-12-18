/** Pure unit maths and formatting (no React Native), so it can be tested on its own. */
export type Units = 'metric' | 'imperial';

export const LB_PER_KG = 2.2046226218;
export const CM_PER_IN = 2.54;
export const M_PER_MI = 1609.344;
export const FT_PER_M = 3.2808399;
export const ML_PER_FLOZ = 29.5735296;

const imp = (u: Units) => u === 'imperial';

// ---- weight ----

export const weightUnit = (u: Units) => (imp(u) ? 'lb' : 'kg');
/** kg → shown number. */
export const toWeight = (kg: number, u: Units) => (imp(u) ? kg * LB_PER_KG : kg);
/** shown number → kg. */
export const fromWeight = (v: number, u: Units) => (imp(u) ? v / LB_PER_KG : v);
/** "72.4 kg" / "159.6 lb". */
export const fmtWeight = (kg: number, u: Units, digits = 1) => `${toWeight(kg, u).toFixed(digits)} ${weightUnit(u)}`;
/** "−1.2 kg" with a real minus sign; "+0.4 lb". */
export function fmtWeightChange(kg: number, u: Units, digits = 1) {
  const v = toWeight(kg, u);
  const s = Math.abs(v).toFixed(digits);
  return `${Number(s) === 0 ? '' : v < 0 ? '−' : '+'}${s} ${weightUnit(u)}`;
}

// ---- distance and pace ----

export const distanceUnit = (u: Units) => (imp(u) ? 'mi' : 'km');
/** metres → km or miles. */
export const toDistance = (m: number, u: Units) => m / (imp(u) ? M_PER_MI : 1000);
/** "2.45" (2 decimals under 10, then 1). Pair with `distanceUnit`. */
export function fmtDistance(m: number, u: Units) {
  const v = toDistance(m, u);
  return v.toFixed(v < 10 ? 2 : 1);
}
/** Metres per split: 1 km or 1 mile. */
export const splitLengthM = (u: Units) => (imp(u) ? M_PER_MI : 1000);
export const paceUnit = (u: Units) => (imp(u) ? '/mi' : '/km');
/** Seconds per km → seconds per km or per mile. */
export const toPace = (secPerKm: number | null, u: Units) => (secPerKm == null ? null : imp(u) ? secPerKm * (M_PER_MI / 1000) : secPerKm);

// ---- height ----

/** "175 cm" / "5′ 9″". */
export function fmtHeight(cm: number, u: Units) {
  if (!imp(u)) return `${Math.round(cm)} cm`;
  const inches = Math.round(cm / CM_PER_IN);
  return `${Math.floor(inches / 12)}′ ${inches % 12}″`;
}

// ---- elevation ----

export const elevationUnit = (u: Units) => (imp(u) ? 'ft' : 'm');
export const toElevation = (m: number, u: Units) => (imp(u) ? m * FT_PER_M : m);

// ---- water ----

/** "1.25 L" / "42 fl oz". */
export function fmtWater(ml: number, u: Units) {
  if (imp(u)) return `${Math.round(ml / ML_PER_FLOZ)} fl oz`;
  return `${(ml / 1000).toFixed(2).replace(/\.?0+$/, '')} L`;
}
/** One glass (250 ml): "250 ml" / "8 fl oz". */
export const fmtGlass = (ml: number, u: Units) => (imp(u) ? `${Math.round(ml / ML_PER_FLOZ)} fl oz` : `${ml} ml`);
