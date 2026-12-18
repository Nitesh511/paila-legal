import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Metric / imperial display (user decision, Step 13). The database ALWAYS stores metric
 * (kg, cm, m, ml); only what the user sees and types is converted.
 *
 * The choice lives in this store (so any component can read it without a database read) and is
 * mirrored to `profiles.units` (so it syncs). `setUnits` in `@/features/settings` writes both.
 */
import type { Units } from './units-format';

export * from './units-format';

export const useUnits = create<{ units: Units }>()(
  persist(() => ({ units: 'metric' as Units }), { name: 'units', storage: createJSONStorage(() => Storage) }),
);

/** Current units for render (reactive). */
export const useUnit = () => useUnits((s) => s.units);
