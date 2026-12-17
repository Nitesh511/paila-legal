import Storage from 'expo-sqlite/kv-store';

const KEY = 'intro-seen';

/** The intro story is shown once. Replay is possible from Profile. */
export const hasSeenIntro = () => Storage.getItemSync(KEY) === '1';
export const markIntroSeen = () => Storage.setItemSync(KEY, '1');
