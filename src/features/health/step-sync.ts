import Storage from 'expo-sqlite/kv-store';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { upsertDailySteps } from '@/lib/db';
import { dayKey } from '@/lib/time';

import { openHealthConnectInstall, stepSource, type StepMode } from './sources';

/** How many days back we refresh on each read (late watch syncs can change yesterday). */
const DAYS_BACK = 7;
/** Health Connect has no "new steps" event, so we re-read this often while the app is open. */
const POLL_MS = 60_000;
/** Live change events can fire per step: read at most this often. */
const MIN_GAP_MS = 3_000;

export type StepProblem = 'denied' | 'install' | 'unavailable' | 'no-dev-build' | 'error';

type StepState = {
  /** Our own counter (default) or Apple Health / Health Connect. Saved on the phone. */
  mode: StepMode;
  /** The user started step counting and gave permission. Saved on the phone. */
  connected: boolean;
  /** Last successful read (epoch ms). */
  lastReadAt: number | null;
  problem: StepProblem | null;
  busy: boolean;
};

export const useSteps = create<StepState>()(
  persist(() => ({ mode: 'phone', connected: false, lastReadAt: null, problem: null, busy: false }) as StepState, {
    name: 'step-source',
    version: 1,
    storage: createJSONStorage(() => Storage),
    partialize: ({ mode, connected, lastReadAt }) => ({ mode, connected, lastReadAt }),
    // v0 only had Health Connect / Apple Health: start fresh so the own counter is offered first.
    migrate: () => ({ mode: 'phone', connected: false, lastReadAt: null }) as Partial<StepState> as StepState,
  }),
);

function lastDays(n: number) {
  const now = new Date();
  return Array.from({ length: n }, (_, i) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)));
}

let running: Promise<void> | null = null;
let lastStart = 0;

/** Reads the last 7 days of step totals from the OS and saves any that changed. Safe to call often. */
export function refreshSteps(force = false): Promise<void> {
  const { mode, connected } = useSteps.getState();
  const src = stepSource(mode);
  if (!src || !connected) return Promise.resolve();
  if (running) return running;
  if (!force && Date.now() - lastStart < MIN_GAP_MS) return Promise.resolve();
  lastStart = Date.now();
  running = (async () => {
    try {
      const totals = await src.readDays(lastDays(DAYS_BACK));
      for (const [day, steps] of Object.entries(totals)) upsertDailySteps(day, steps, src.dbSource);
      useSteps.setState({ lastReadAt: Date.now(), problem: null });
    } catch (e) {
      console.warn('[steps] read failed', e);
      useSteps.setState({ problem: 'error' });
    } finally {
      running = null;
    }
  })();
  return running;
}

/** "Start counting" button: checks the phone, shows the OS permission prompt, then reads. */
export async function connectSteps(mode: StepMode): Promise<boolean> {
  const src = stepSource(mode);
  useSteps.setState({ mode });
  if (!src) {
    useSteps.setState({ problem: 'no-dev-build' });
    return false;
  }
  useSteps.setState({ busy: true, problem: null });
  try {
    const ok = await src.check();
    if (ok === 'install') {
      useSteps.setState({ problem: 'install' });
      openHealthConnectInstall();
      return false;
    }
    if (ok === 'unavailable') {
      useSteps.setState({ problem: 'unavailable' });
      return false;
    }
    const granted = await src.requestAccess();
    useSteps.setState({ connected: granted, problem: granted ? null : 'denied' });
    if (granted) await refreshSteps(true);
    return granted;
  } catch (e) {
    console.warn('[steps] connect failed', e);
    useSteps.setState({ problem: 'error' });
    return false;
  } finally {
    useSteps.setState({ busy: false });
  }
}

/** "Change" link: stops the current source so the user can pick again. Saved steps stay. */
export function disconnectSteps() {
  const { mode } = useSteps.getState();
  stepSource(mode)?.stop?.();
  useSteps.setState({ connected: false, problem: null });
}

/**
 * Keeps today's steps fresh while the app is open: on start, when the app comes back to the
 * front, every minute, and on live change events. Mount once (tabs layout).
 */
export function useStepSync() {
  const connected = useSteps((s) => s.connected);
  const mode = useSteps((s) => s.mode);
  useEffect(() => {
    const src = stepSource(mode);
    if (!connected || !src) return;
    let active = AppState.currentState === 'active';

    // Permission can be taken away in system settings: notice it and show "Connect" again.
    src
      .hasAccess()
      .then((ok) => {
        if (ok) {
          src.resume?.();
          refreshSteps(true);
        } else useSteps.setState({ connected: false, problem: 'denied' });
      })
      .catch(() => refreshSteps(true));

    const appSub = AppState.addEventListener('change', (s) => {
      active = s === 'active';
      if (active) {
        src.resume?.();
        refreshSteps(true);
      }
    });
    const timer = setInterval(() => active && refreshSteps(), POLL_MS);
    const unwatch = src.watch?.(() => active && refreshSteps());
    return () => {
      appSub.remove();
      clearInterval(timer);
      unwatch?.();
    };
  }, [connected, mode]);
}
