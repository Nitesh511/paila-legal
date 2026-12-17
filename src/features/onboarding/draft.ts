import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

export type OnboardingDraft = {
  sex: Sex | null;
  age: number;
  heightCm: number;
  weightKg: number;
  /** null until the user has seen the target screen (then it defaults from weight). */
  targetKg: number | null;
  weeks: number;
  activity: ActivityLevel | null;
};

type Store = OnboardingDraft & {
  set: (patch: Partial<OnboardingDraft>) => void;
  reset: () => void;
};

/**
 * Saving to disk on every ruler tick would block the JS thread, so writes wait until
 * the value has been still for 400 ms. The in-memory store updates instantly.
 */
let saveTimer: ReturnType<typeof setTimeout> | undefined;
const debouncedStorage = {
  getItem: (key: string) => Storage.getItem(key),
  setItem: (key: string, value: string) => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => Storage.setItem(key, value), 400);
  },
  removeItem: (key: string) => Storage.removeItem(key),
};

const DEFAULTS: OnboardingDraft = { sex: null, age: 25, heightCm: 170, weightKg: 70, targetKg: null, weeks: 12, activity: null };

/** Answers while onboarding is in progress. Saved on the phone, so leaving half-way keeps them. */
export const useOnboarding = create<Store>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      set: (patch) => set(patch),
      reset: () => set(DEFAULTS),
    }),
    {
      name: 'onboarding-draft',
      storage: createJSONStorage(() => debouncedStorage),
      partialize: ({ set: _s, reset: _r, ...data }) => data,
    },
  ),
);
