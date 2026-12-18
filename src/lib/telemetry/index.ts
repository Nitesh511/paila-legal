import * as Sentry from '@sentry/react-native';
import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import type PostHogType from 'posthog-react-native';

import { useTelemetry } from './settings';

export { DEFAULT_TELEMETRY, useTelemetry, type TelemetrySettings } from './settings';

/**
 * Crash reports (Sentry) and anonymous usage stats (PostHog), PDF 3 "Ops". Both are off unless
 * their key is set in .env.local (EXPO_PUBLIC_SENTRY_DSN, EXPO_PUBLIC_POSTHOG_KEY, optional
 * EXPO_PUBLIC_POSTHOG_HOST) and the user's switch is on. Never send health values, names or
 * locations: events carry a name and, at most, a non-personal label.
 */
const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN ?? '';
const POSTHOG_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY ?? '';
const POSTHOG_HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com';

export const crashReportsAvailable = SENTRY_DSN.length > 0;
export const usageStatsAvailable = POSTHOG_KEY.length > 0;

/* ---------- Sentry ---------- */

let sentryOn = false;

function startSentry() {
  if (sentryOn || !crashReportsAvailable) return;
  Sentry.init({
    dsn: SENTRY_DSN,
    sendDefaultPii: false, // no IP address, no user
    environment: __DEV__ ? 'development' : 'production',
    tracesSampleRate: 0,
    attachScreenshot: false,
    attachViewHierarchy: false,
    beforeBreadcrumb: (b) => (b.category === 'console' ? null : b), // logs may hold data
    beforeSend: (event) => {
      delete event.user;
      return event;
    },
  });
  sentryOn = true;
}

function stopSentry() {
  if (!sentryOn) return;
  sentryOn = false;
  Sentry.close().catch(() => {});
}

/** Call once at start-up (root layout module), and again whenever the switch changes. */
export function initTelemetry() {
  const s = useTelemetry.getState();
  if (s.crashReports) startSentry();
  else stopSentry();
  if (s.usageStats) void startPostHog();
  else void stopPostHog();
}

useTelemetry.subscribe(initTelemetry);

/** Wraps the root component so render errors are reported (a plain component without a DSN). */
export function withCrashReports<P extends Record<string, unknown>>(Root: React.ComponentType<P>): React.ComponentType<P> {
  return crashReportsAvailable ? Sentry.wrap(Root) : Root;
}

/** Report an error that was caught (and shown to the user) but should still be fixed. */
export function reportError(e: unknown) {
  if (sentryOn) Sentry.captureException(e);
}

/* ---------- PostHog ---------- */

let posthog: PostHogType | null = null;

async function startPostHog() {
  if (!usageStatsAvailable) return;
  if (posthog) {
    await posthog.optIn();
    return;
  }
  const { default: PostHog } = await import('posthog-react-native');
  posthog = new PostHog(POSTHOG_KEY, { host: POSTHOG_HOST, captureAppLifecycleEvents: true, disableGeoip: true });
}

async function stopPostHog() {
  if (!posthog) return;
  await posthog.optOut();
  posthog.reset();
}

/** Event names used by the app (one place, so the funnel in PostHog stays tidy). */
export type TrackEvent =
  | 'onboarding_step'
  | 'onboarding_done'
  | 'plan_edited'
  | 'walk_saved'
  | 'sync_done'
  | 'transfer_sent'
  | 'transfer_received'
  | 'badge_earned'
  | 'data_exported'
  | 'data_deleted';

/** Anonymous event. Properties must not hold health values or anything personal. */
export function track(event: TrackEvent, props?: Record<string, string | number | boolean>) {
  if (posthog && useTelemetry.getState().usageStats) posthog.capture(event, props);
}

/** Root layout: one screen event per route, ids removed (/history/<uuid> → /history/[id]). */
export function useScreenTracking() {
  const path = usePathname();
  useEffect(() => {
    if (!posthog || !useTelemetry.getState().usageStats) return;
    void posthog.screen(path.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, '[id]'));
  }, [path]);
}
