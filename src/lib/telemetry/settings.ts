import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Privacy switches (Profile → Settings). Health data is never sent with either.
 *   crashReports – Sentry: what broke and where, so it can be fixed. On by default.
 *   usageStats   – PostHog: anonymous screen and button events. Off until the user turns it on
 *                  (consent for non-essential analytics, PDF 10.3).
 */
export type TelemetrySettings = { crashReports: boolean; usageStats: boolean };

export const DEFAULT_TELEMETRY: TelemetrySettings = { crashReports: true, usageStats: false };

export const useTelemetry = create<TelemetrySettings>()(
  persist(() => ({ ...DEFAULT_TELEMETRY }), {
    name: 'telemetry',
    storage: createJSONStorage(() => Storage),
  }),
);
