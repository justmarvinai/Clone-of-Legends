import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** quick: cast on key press. release: aim while held. confirm: aim, then left click. */
export type CastMode = 'quick' | 'release' | 'confirm';

export interface Settings {
  castMode: CastMode;
  cameraLocked: boolean;
  volume: number;
  shake: number;
  overlay: boolean;
  set: (change: Partial<Omit<Settings, 'set'>>) => void;
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      castMode: 'quick',
      cameraLocked: true,
      volume: 0.6,
      shake: 1,
      overlay: true,
      set: (change) => set(change),
    }),
    { name: 'sunderlight.settings', version: 1 },
  ),
);
