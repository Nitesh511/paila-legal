import Storage from 'expo-sqlite/kv-store';

export type GoalKind = 'steps' | 'water';

/** Confetti only once per goal per day (PDF 8). */
export function claimCelebration(kind: GoalKind, day: string): boolean {
  const key = `celebrated:${kind}:${day}`;
  if (Storage.getItemSync(key) === '1') return false;
  Storage.setItemSync(key, '1');
  return true;
}
