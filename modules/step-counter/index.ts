import { requireOptionalNativeModule } from 'expo';

/** Our own Android step counter (native code in ./android). Null on iOS, web and in Expo Go. */
type StepCounterNative = {
  isAvailable(): boolean;
  isEnabled(): boolean;
  start(seedDay: string, seedSteps: number): void;
  stop(): void;
  getSteps(days: string[]): Record<string, number>;
  /** Missing in dev builds made before Step 13. */
  clearData?(): void;
};

export const StepCounter = requireOptionalNativeModule<StepCounterNative>('HealthyStepCounter');
