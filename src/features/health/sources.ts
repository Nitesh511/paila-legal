import { isRunningInExpoGo } from 'expo';
import { Linking, PermissionsAndroid, Platform } from 'react-native';

import { getDaySummary, type StepSourceId } from '@/lib/db';
import { dayKey, dayRange } from '@/lib/time';

import { StepCounter } from '../../../modules/step-counter';

/**
 * Where daily step totals come from.
 * Default ("phone" mode) is our own counter, no other app needed:
 * - Android: our native step counter (modules/step-counter) keeps the step chip on from a small
 *   foreground service and saves steps per day on the phone.
 * - iOS: the iPhone's motion chip (CoreMotion) records steps all the time; we read daily totals.
 * Optional ("health" mode): Apple Health / Health Connect, which also include watch steps.
 * Native modules are loaded with `import()` inside the functions, so Expo Go never touches them.
 */
export type StepMode = 'phone' | 'health';

export type StepSource = {
  kind: 'phone' | 'motion' | 'apple_health' | 'health_connect';
  dbSource: StepSourceId;
  name: string;
  /** Can this phone read steps at all? `install` = Health Connect must be installed or updated first. */
  check(): Promise<'ok' | 'install' | 'unavailable'>;
  /** Shows the OS permission prompt. True when we may read. */
  requestAccess(): Promise<boolean>;
  /** True when permission was already given (no prompt). */
  hasAccess(): Promise<boolean>;
  /** Total steps per local day for the given 'YYYY-MM-DD' days. */
  readDays(days: string[]): Promise<Record<string, number>>;
  /** Calls back when the OS has new steps (where supported). Returns an unsubscribe function. */
  watch?(onChange: () => void): () => void;
  /** Makes sure counting is running (our Android counter after a force-stop). */
  resume?(): void;
  /** Stops counting when the user switches source. */
  stop?(): void;
};

const STEP = 'HKQuantityTypeIdentifierStepCount' as const;

const appleHealth: StepSource = {
  kind: 'apple_health',
  dbSource: 'healthkit',
  name: 'Apple Health',
  async check() {
    const HK = await import('@kingstinct/react-native-healthkit');
    return (await HK.isHealthDataAvailableAsync()) ? 'ok' : 'unavailable';
  },
  async requestAccess() {
    const HK = await import('@kingstinct/react-native-healthkit');
    // Apple never tells apps whether *read* access was refused (privacy): a refusal just reads 0.
    return HK.requestAuthorization({ toRead: [STEP] });
  },
  async hasAccess() {
    const HK = await import('@kingstinct/react-native-healthkit');
    const status = await HK.getRequestStatusForAuthorization({ toRead: [STEP] });
    return status === HK.AuthorizationRequestStatus.unnecessary;
  },
  async readDays(days) {
    const HK = await import('@kingstinct/react-native-healthkit');
    const out: Record<string, number> = {};
    await Promise.all(
      days.map(async (day) => {
        const [start, end] = dayRange(day);
        const r = await HK.queryStatisticsForQuantity(STEP, ['cumulativeSum'], {
          unit: 'count',
          filter: { date: { startDate: new Date(start), endDate: new Date(end) } },
        });
        out[day] = r.sumQuantity?.quantity ?? 0;
      }),
    );
    return out;
  },
  watch(onChange) {
    let sub: { remove: () => boolean } | undefined;
    let stopped = false;
    import('@kingstinct/react-native-healthkit')
      .then((HK) => {
        if (!stopped) sub = HK.subscribeToChanges(STEP, onChange);
      })
      .catch(() => {});
    return () => {
      stopped = true;
      sub?.remove();
    };
  },
};

const HC_PACKAGE = 'com.google.android.apps.healthdata';

const healthConnect: StepSource = {
  kind: 'health_connect',
  dbSource: 'health_connect',
  name: 'Health Connect',
  async check() {
    const HC = await import('react-native-health-connect');
    const status = await HC.getSdkStatus();
    if (status === HC.SdkAvailabilityStatus.SDK_AVAILABLE) return (await HC.initialize()) ? 'ok' : 'unavailable';
    if (status === HC.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'install';
    return 'unavailable';
  },
  async requestAccess() {
    const HC = await import('react-native-health-connect');
    await HC.initialize();
    const granted = await HC.requestPermission([{ accessType: 'read', recordType: 'Steps' }]);
    return granted.some((p) => 'recordType' in p && p.recordType === 'Steps' && p.accessType === 'read');
  },
  async hasAccess() {
    const HC = await import('react-native-health-connect');
    await HC.initialize();
    const granted = await HC.getGrantedPermissions();
    return granted.some((p) => 'recordType' in p && p.recordType === 'Steps' && p.accessType === 'read');
  },
  async readDays(days) {
    const HC = await import('react-native-health-connect');
    const out: Record<string, number> = {};
    await Promise.all(
      days.map(async (day) => {
        const [start, end] = dayRange(day);
        // The aggregate removes duplicates when two apps (e.g. phone + watch) record the same steps.
        const r = await HC.aggregateRecord({
          recordType: 'Steps',
          timeRangeFilter: { operator: 'between', startTime: new Date(start).toISOString(), endTime: new Date(end).toISOString() },
        });
        out[day] = r.COUNT_TOTAL ?? 0;
      }),
    );
    return out;
  },
};

/** Our own counter on Android (needs the development build; Expo Go does not have it). */
const androidPhone: StepSource = {
  kind: 'phone',
  dbSource: 'app',
  name: 'this phone',
  async check() {
    return StepCounter?.isAvailable() ? 'ok' : 'unavailable';
  },
  async requestAccess() {
    const { Pedometer } = await import('expo-sensors');
    // "Physical activity" permission (Android 10+) is needed to read the step chip.
    if (!(await Pedometer.requestPermissionsAsync()).granted) return false;
    // Android 13+: allow the small "steps today" notification. Counting works even if refused.
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(() => null);
    }
    const today = dayKey();
    StepCounter?.start(today, getDaySummary(today).steps); // keep steps already shown today
    return true;
  },
  async hasAccess() {
    const { Pedometer } = await import('expo-sensors');
    return !!StepCounter?.isEnabled() && (await Pedometer.getPermissionsAsync()).granted;
  },
  async readDays(days) {
    const all = StepCounter?.getSteps(days) ?? {};
    // Days before the counter started are 0 here: leave whatever we already had for them.
    return Object.fromEntries(Object.entries(all).filter(([, n]) => n > 0));
  },
  watch(onChange) {
    // Reading our own counter is cheap (saved on the phone): check every few seconds for a live ring.
    const t = setInterval(onChange, 4000);
    return () => clearInterval(t);
  },
  resume() {
    if (StepCounter?.isEnabled()) StepCounter.start(dayKey(), 0);
  },
  stop() {
    StepCounter?.stop();
  },
};

/** iPhone motion chip (CoreMotion): it records steps all day by itself; we read the last 7 days. */
const motion: StepSource = {
  kind: 'motion',
  dbSource: 'app',
  name: 'this iPhone',
  async check() {
    const { Pedometer } = await import('expo-sensors');
    return (await Pedometer.isAvailableAsync()) ? 'ok' : 'unavailable';
  },
  async requestAccess() {
    const { Pedometer } = await import('expo-sensors');
    return (await Pedometer.requestPermissionsAsync()).granted;
  },
  async hasAccess() {
    const { Pedometer } = await import('expo-sensors');
    return (await Pedometer.getPermissionsAsync()).granted;
  },
  async readDays(days) {
    const { Pedometer } = await import('expo-sensors');
    const out: Record<string, number> = {};
    const now = Date.now();
    await Promise.all(
      days.map(async (day) => {
        const [start, end] = dayRange(day);
        try {
          const r = await Pedometer.getStepCountAsync(new Date(start), new Date(Math.min(end, now)));
          out[day] = r.steps;
        } catch {
          // CoreMotion keeps only the last 7 days; older days are simply left alone.
        }
      }),
    );
    return out;
  },
  watch(onChange) {
    let sub: { remove: () => void } | undefined;
    let stopped = false;
    import('expo-sensors')
      .then(({ Pedometer }) => {
        if (!stopped) sub = Pedometer.watchStepCount(onChange);
      })
      .catch(() => {});
    return () => {
      stopped = true;
      sub?.remove();
    };
  },
};

/** The step source for this mode, phone and build, or null when not possible here. */
export function stepSource(mode: StepMode): StepSource | null {
  const go = isRunningInExpoGo();
  if (Platform.OS === 'ios') return mode === 'phone' ? motion : go ? null : appleHealth;
  if (Platform.OS === 'android') return go ? null : mode === 'phone' ? (StepCounter ? androidPhone : null) : healthConnect;
  return null;
}

/** Name of the optional health app on this platform. */
export const HEALTH_APP_NAME = Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect';

/** Opens the Play Store page to install or update Health Connect (Android 13 and older). */
export function openHealthConnectInstall() {
  Linking.openURL(`market://details?id=${HC_PACKAGE}&url=healthconnect%3A%2F%2Fonboarding`).catch(() =>
    Linking.openURL(`https://play.google.com/store/apps/details?id=${HC_PACKAGE}`),
  );
}

/** Opens the place where the user can change step permissions later. */
export async function openStepSettings(kind: StepSource['kind']) {
  if (kind === 'health_connect') {
    const HC = await import('react-native-health-connect');
    HC.openHealthConnectSettings();
  } else {
    // iOS: Health permissions live in the Health app; app settings is the closest we can open.
    Linking.openSettings();
  }
}
