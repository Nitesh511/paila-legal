import { useEffect } from 'react';
import { AppState, Linking, PermissionsAndroid, Platform } from 'react-native';
import { create } from 'zustand';

import { WalkTracker, type WalkStatus } from '../../../modules/walk-tracker';
import { getActiveGoal, newId, recentWeights, saveActivity } from '@/lib/db';
import { track as trackEvent } from '@/lib/telemetry';
import { distanceUnit, fmtDistance, paceUnit, toPace, useUnits } from '@/lib/units';

import { addFix, bbox, emptyTrack, encodePolyline, formatPace, paceSecPerKm, simplify, type Track } from './geo';

/**
 * Walk controller. The native recorder (modules/walk-tracker) owns the walk and keeps it on disk;
 * this store mirrors it for the UI: it pulls new fixes once a second, filters them (geo.ts) and
 * keeps the running stats. If the app was killed mid-walk, `useWalkSync` picks the walk up again.
 */

export type WalkState = {
  status: WalkStatus;
  walkId: string | null;
  startedAt: number;
  activeMs: number;
  steps: number;
  error: string | null;
  track: Track;
  /** Last raw accuracy in metres, for the GPS signal dot (null = no fix yet). */
  gpsAccuracy: number | null;
  /** Native points already read, and the segment of the last one. */
  fetched: number;
  segment: number;
  weightKg: number;
  /** When Stop was pressed (0 if the app restarted since: then start + walking time is used). */
  endedAt: number;
};

const initial: WalkState = {
  status: 'idle',
  walkId: null,
  startedAt: 0,
  activeMs: 0,
  steps: 0,
  error: null,
  track: emptyTrack(),
  gpsAccuracy: null,
  fetched: 0,
  segment: 0,
  weightKg: 70,
  endedAt: 0,
};

export const useWalk = create<WalkState>()(() => initial);

/** False in Expo Go / web: walks need the development build. */
export const walkAvailable = WalkTracker != null;

function bodyWeightKg(): number {
  return recentWeights(1)[0]?.weightKg ?? getActiveGoal()?.startWeightKg ?? 70;
}

let lastNotified = 0;

/** Reads new fixes and the clock from the native recorder. Cheap: only points not read yet. */
export function pollWalk() {
  if (!WalkTracker) return;
  const n = WalkTracker.getState();
  const s = useWalk.getState();
  if (n.status === 'idle') {
    if (s.status !== 'idle') useWalk.setState(initial);
    return;
  }
  // a different walk than the one in memory (e.g. after the app was killed): start the mirror again
  const fresh = s.walkId !== n.walkId;
  let track = fresh ? emptyTrack() : s.track;
  let fetched = fresh ? 0 : s.fetched;
  let segment = fresh ? 0 : s.segment;
  const weightKg = fresh ? bodyWeightKg() : s.weightKg;
  let gpsAccuracy = fresh ? null : s.gpsAccuracy;

  if (n.pointCount > fetched) {
    const pts = WalkTracker.getPoints(fetched);
    for (const p of pts) {
      track = addFix(track, p, weightKg, p.seg !== segment);
      segment = p.seg;
      gpsAccuracy = p.acc;
    }
    fetched += pts.length;
  }
  useWalk.setState({
    status: n.status,
    walkId: n.walkId,
    startedAt: n.startedAt,
    activeMs: n.activeMs,
    steps: n.steps,
    error: n.error,
    track,
    fetched,
    segment,
    weightKg,
    gpsAccuracy,
  });
  // notification text (Android): at most every 5 s, it redraws the whole notification
  if (n.status === 'recording' && track !== s.track && Date.now() - lastNotified > 5000) {
    lastNotified = Date.now();
    const u = useUnits.getState().units;
    const pace = formatPace(toPace(paceSecPerKm(track.distanceM, n.activeMs), u));
    WalkTracker.setNotificationText(`${fmtDistance(track.distanceM, u)} ${distanceUnit(u)} · ${pace} ${paceUnit(u)}`);
  }
}

export type PermissionResult = 'granted' | 'denied' | 'blocked';

/** Asks for "while using the app" location (never background). Also notifications + motion on Android. */
export async function requestWalkPermission(): Promise<PermissionResult> {
  if (Platform.OS === 'android') {
    const P = PermissionsAndroid.PERMISSIONS;
    const r = await PermissionsAndroid.requestMultiple([P.ACCESS_FINE_LOCATION, P.ACCESS_COARSE_LOCATION]);
    const fine = r[P.ACCESS_FINE_LOCATION];
    if (fine !== 'granted') return fine === 'never_ask_again' ? 'blocked' : 'denied';
    // Nice to have: the notification with time/distance, and steps during the walk. Not required.
    const extra: (typeof P)[keyof typeof P][] = [];
    if (Number(Platform.Version) >= 33 && !(await PermissionsAndroid.check(P.POST_NOTIFICATIONS))) extra.push(P.POST_NOTIFICATIONS);
    if (Number(Platform.Version) >= 29 && !(await PermissionsAndroid.check(P.ACTIVITY_RECOGNITION))) extra.push(P.ACTIVITY_RECOGNITION);
    if (extra.length) await PermissionsAndroid.requestMultiple(extra).catch(() => null);
    return 'granted';
  }
  if (!WalkTracker?.requestPermission) return 'denied';
  const before = WalkTracker.getPermission?.();
  if (before === 'denied') return 'blocked'; // iOS asks only once; after that it is Settings
  const r = await WalkTracker.requestPermission();
  return r === 'granted' ? 'granted' : 'denied';
}

export const openLocationSettings = () => Linking.openSettings();

export type StartResult = 'started' | 'unavailable' | 'gps-off' | PermissionResult;

/** Checks permission and that location is on. Call before the countdown so it never waits on a prompt. */
export async function prepareWalk(): Promise<StartResult> {
  if (!WalkTracker) return 'unavailable';
  const p = await requestWalkPermission();
  if (p !== 'granted') return p;
  if (!WalkTracker.isLocationEnabled()) return 'gps-off';
  return 'started';
}

export function startWalk() {
  if (!WalkTracker) return;
  const id = newId();
  WalkTracker.start(id, Date.now());
  useWalk.setState({ ...initial, status: 'recording', walkId: id, startedAt: Date.now(), weightKg: bodyWeightKg() });
  pollWalk();
}

export function pauseWalk() {
  WalkTracker?.pause();
  pollWalk();
}

export function resumeWalk() {
  WalkTracker?.resume();
  pollWalk();
}

export function stopWalk() {
  WalkTracker?.stop();
  useWalk.setState({ endedAt: Date.now() });
  pollWalk();
}

export function discardWalk() {
  WalkTracker?.clear();
  useWalk.setState(initial);
}

/** The finished walk as it will be saved. */
export function walkSummary(s: WalkState = useWalk.getState()) {
  const { track } = s;
  const movingSec = Math.round(s.activeMs / 1000);
  const pace = paceSecPerKm(track.distanceM, s.activeMs);
  return {
    distanceM: track.distanceM,
    movingSec,
    avgPaceSKm: pace != null ? Math.round(pace) : null,
    kcal: Math.round(track.kcal),
    steps: s.steps > 0 ? s.steps : null,
    elevGainM: Math.round(track.elevGainM),
  };
}

/** Saves the stopped walk to SQLite and clears the native recorder. Returns the activity id. */
export function saveWalk(): string | null {
  const s = useWalk.getState();
  if (!s.walkId) return null;
  pollWalk(); // last points
  const st = useWalk.getState();
  const sum = walkSummary(st);
  const route = simplify(st.track.kept, 3);
  const box = bbox(route);
  saveActivity(
    {
      id: st.walkId!,
      startedAt: st.startedAt,
      endedAt: st.endedAt || st.startedAt + st.activeMs,
      ...sum,
      polyline: route.length > 1 ? encodePolyline(route) : null,
      bbox: box ? JSON.stringify(box) : null,
    },
    st.track.kept.map((p) => ({ recordedAt: p.t, lat: p.lat, lng: p.lng, altM: p.alt, accuracyM: p.acc, speedMps: p.speed })),
  );
  WalkTracker?.clear();
  useWalk.setState(initial);
  trackEvent('walk_saved');
  return st.walkId;
}

/**
 * Mount once (tabs layout). Picks up a walk that was running when the app was closed, restarts the
 * native recorder if the system stopped it, and polls once a second while a walk is open.
 */
export function useWalkSync() {
  const status = useWalk((s) => s.status);
  const active = status === 'recording' || status === 'paused';

  useEffect(() => {
    if (!WalkTracker) return;
    const wake = () => {
      WalkTracker!.ensureRunning();
      pollWalk();
    };
    const t = setTimeout(wake, 0); // not synchronously in the effect (setState-in-effect lint)
    const sub = AppState.addEventListener('change', (st) => st === 'active' && wake());
    return () => {
      clearTimeout(t);
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    // iOS keeps the app alive in the background during a walk; the native side records anyway, so JS
    // only polls when visible. Android keeps polling for the notification text.
    const id = setInterval(() => {
      if (Platform.OS === 'ios' && AppState.currentState !== 'active') return;
      pollWalk();
    }, 1000);
    return () => clearInterval(id);
  }, [active]);
}
