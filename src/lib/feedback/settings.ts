import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Feedback settings (sound + vibration on/off), saved on the phone in SQLite's key-value store. */
type FeedbackSettings = {
  soundOn: boolean;
  hapticsOn: boolean;
  setSoundOn: (on: boolean) => void;
  setHapticsOn: (on: boolean) => void;
};

export const useFeedbackSettings = create<FeedbackSettings>()(
  persist(
    (set) => ({
      soundOn: true,
      hapticsOn: true,
      setSoundOn: (soundOn) => set({ soundOn }),
      setHapticsOn: (hapticsOn) => set({ hapticsOn }),
    }),
    {
      name: 'feedback-settings',
      storage: createJSONStorage(() => Storage),
      partialize: ({ soundOn, hapticsOn }) => ({ soundOn, hapticsOn }),
    },
  ),
);
