import { requireOptionalNativeModule } from 'expo';

/**
 * Our own walk recorder (native code in ./android and ./ios). It only stores raw GPS fixes and
 * the steps of the walk, on disk, so a walk survives a locked screen or the app being killed.
 * Filtering and stats are in JS (src/features/tracking). Null in Expo Go and on web.
 */
export type WalkStatus = 'idle' | 'recording' | 'paused' | 'stopped';

export type NativeWalkState = {
  status: WalkStatus;
  walkId: string | null;
  startedAt: number;
  /** Walking time so far, pauses excluded. */
  activeMs: number;
  steps: number;
  pointCount: number;
  /** Goes up by one after every resume. */
  segment: number;
  /** 'location-permission' | 'gps-off' | 'no-gps' | 'service: …' */
  error: string | null;
};

export type NativeFix = {
  t: number;
  lat: number;
  lng: number;
  acc: number | null;
  alt: number | null;
  speed: number | null;
  seg: number;
};

type WalkTrackerNative = {
  isLocationEnabled(): boolean;
  /** iOS only (Android asks from JS with PermissionsAndroid). */
  getPermission?(): 'granted' | 'denied' | 'undetermined';
  requestPermission?(): Promise<'granted' | 'denied' | 'undetermined'>;
  start(walkId: string, startedAt: number): void;
  pause(): void;
  resume(): void;
  ensureRunning(): void;
  stop(): void;
  clear(): void;
  getState(): NativeWalkState;
  getPoints(from: number): NativeFix[];
  /** Android notification text (distance, pace). No-op on iOS. */
  setNotificationText(text: string): void;
};

export const WalkTracker = requireOptionalNativeModule<WalkTrackerNative>('HealthyWalkTracker');
