import type { Href } from 'expo-router';

/** Onboarding order. The plan reveal (Step 7) comes after the last question. */
export const ONBOARDING_STEPS = [
  { key: 'sex', href: '/onboarding' },
  { key: 'age', href: '/onboarding/age' },
  { key: 'height', href: '/onboarding/height' },
  { key: 'weight', href: '/onboarding/weight' },
  { key: 'target', href: '/onboarding/target' },
  { key: 'timeline', href: '/onboarding/timeline' },
  { key: 'activity', href: '/onboarding/activity' },
  { key: 'plan', href: '/onboarding/plan' },
] as const satisfies readonly { key: string; href: Href }[];

export type StepKey = (typeof ONBOARDING_STEPS)[number]['key'];

export const QUESTION_COUNT = ONBOARDING_STEPS.length - 1;

export function nextHref(key: StepKey): Href {
  const i = ONBOARDING_STEPS.findIndex((s) => s.key === key);
  return ONBOARDING_STEPS[Math.min(i + 1, ONBOARDING_STEPS.length - 1)].href;
}

export const stepIndex = (key: StepKey) => ONBOARDING_STEPS.findIndex((s) => s.key === key);
