import { RulerPicker } from './ruler-picker';
import { CM_PER_IN, LB_PER_KG, useUnit } from '@/lib/units';

// Module-level label functions: the ruler's scrolling list must get stable props (smooth scrolling).
const wholeLabel = (v: number) => String(Math.round(v));
const feetLabel = (inches: number) => `${Math.round(inches / 12)}′`;

type WeightProps = {
  /** Always kilograms, whatever the user sees. */
  valueKg: number;
  onChangeKg: (kg: number) => void;
  minKg?: number;
  maxKg?: number;
  thickness?: number;
  fadeColor?: string;
};

/** Horizontal weight ruler: 0.1 kg ticks, or 0.2 lb ticks in imperial. Re-mounts when units change. */
export function WeightRuler({ valueKg, onChangeKg, minKg = 30, maxKg = 250, thickness = 100, fadeColor }: WeightProps) {
  const u = useUnit();
  if (u === 'imperial') {
    return (
      <RulerPicker
        key="lb"
        min={Math.round(minKg * LB_PER_KG)}
        max={Math.round(maxKg * LB_PER_KG)}
        step={0.2}
        value={valueKg * LB_PER_KG}
        onChange={(lb) => onChangeKg(lb / LB_PER_KG)}
        majorEvery={50}
        midEvery={25}
        spacing={8}
        thickness={thickness}
        formatLabel={wholeLabel}
        fadeColor={fadeColor}
        accessibilityLabel="Weight in pounds"
      />
    );
  }
  return (
    <RulerPicker
      key="kg"
      min={minKg}
      max={maxKg}
      step={0.1}
      value={valueKg}
      onChange={onChangeKg}
      majorEvery={10}
      midEvery={5}
      spacing={10}
      thickness={thickness}
      formatLabel={wholeLabel}
      fadeColor={fadeColor}
      accessibilityLabel="Weight in kilograms"
    />
  );
}

type HeightProps = { valueCm: number; onChangeCm: (cm: number) => void; minCm: number; maxCm: number; thickness?: number };

/** Vertical height ruler: 1 cm ticks, or 1 inch ticks with a label at every foot in imperial. */
export function HeightRuler({ valueCm, onChangeCm, minCm, maxCm, thickness = 110 }: HeightProps) {
  const u = useUnit();
  if (u === 'imperial') {
    return (
      <RulerPicker
        key="in"
        orientation="vertical"
        min={Math.ceil(minCm / CM_PER_IN)}
        max={Math.floor(maxCm / CM_PER_IN)}
        step={1}
        value={Math.round(valueCm / CM_PER_IN)}
        onChange={(inches) => onChangeCm(Math.round(inches * CM_PER_IN))}
        majorEvery={12}
        midEvery={6}
        spacing={14}
        thickness={thickness}
        formatLabel={feetLabel}
        accessibilityLabel="Height in inches"
      />
    );
  }
  return (
    <RulerPicker
      key="cm"
      orientation="vertical"
      min={minCm}
      max={maxCm}
      step={1}
      value={valueCm}
      onChange={onChangeCm}
      majorEvery={10}
      midEvery={5}
      spacing={12}
      thickness={thickness}
      accessibilityLabel="Height in centimetres"
    />
  );
}
