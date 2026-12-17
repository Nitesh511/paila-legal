import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { useFeedbackSettings } from './settings';

/**
 * Short UI sounds. Rules (PDF section 8): short, quiet, mute toggle in the app,
 * and silent when the phone is on silent (playsInSilentMode: false).
 */
const SOURCES = {
  tick: require('@/assets/sounds/tick.wav'),
  tap: require('@/assets/sounds/tap.wav'),
  pop: require('@/assets/sounds/pop.wav'),
  success: require('@/assets/sounds/success.wav'),
  whoosh: require('@/assets/sounds/whoosh.wav'),
} as const;

export type SoundName = keyof typeof SOURCES;

/** Several players per sound so fast repeats (ruler ticks) can overlap instead of cutting off. */
const POOL_SIZE: Record<SoundName, number> = { tick: 4, tap: 2, pop: 3, success: 1, whoosh: 2 };
const VOLUME: Record<SoundName, number> = { tick: 0.35, tap: 0.5, pop: 0.6, success: 0.7, whoosh: 0.5 };

let pools: Record<SoundName, AudioPlayer[]> | null = null;
const next: Record<SoundName, number> = { tick: 0, tap: 0, pop: 0, success: 0, whoosh: 0 };

/** Call once at app start (root layout). Players live for the whole app session. */
export async function initSounds() {
  if (pools) return;
  try {
    await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
  } catch {}
  pools = {} as Record<SoundName, AudioPlayer[]>;
  for (const name of Object.keys(SOURCES) as SoundName[]) {
    pools[name] = Array.from({ length: POOL_SIZE[name] }, () => {
      const p = createAudioPlayer(SOURCES[name]);
      p.volume = VOLUME[name];
      return p;
    });
  }
}

export function playSound(name: SoundName) {
  if (!pools || !useFeedbackSettings.getState().soundOn) return;
  const pool = pools[name];
  const player = pool[next[name]];
  next[name] = (next[name] + 1) % pool.length;
  try {
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {}
}
