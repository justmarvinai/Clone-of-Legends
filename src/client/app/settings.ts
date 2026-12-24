import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Role } from '../../sim/core/hero.ts';
import type { Loadout } from '../../sim/core/items.ts';
import type { Level } from '../../worker/protocol.ts';
import type { OwnKeys } from '../input/bindings.ts';
import type { QualityLevel } from '../render/quality.ts';

/** quick: cast on key press. release: aim while held. confirm: aim, then left click. */
export type CastMode = 'quick' | 'release' | 'confirm';

export interface Settings {
  castMode: CastMode;
  cameraLocked: boolean;
  volume: number;
  shake: number;
  overlay: boolean;
  quality: QualityLevel;
  /** Lowers the resolution for a moment when the graphics card falls behind. */
  dynamicResolution: boolean;
  /** Keys that differ from the usual ones. */
  keys: OwnKeys;
  minimapSide: 'left' | 'right';
  /** Size of the interface, 1 is the size that fits the screen. */
  hudScale: number;
  champion: string;
  role: Role;
  side: 0 | 1;
  /** How well the bots play. */
  difficulty: Level;
  /** Talismans and Oaths the player has chosen, by champion and role, for example `juno.low`. */
  loadouts: Record<string, Loadout>;
  set: (change: Partial<Omit<Settings, 'set'>>) => void;
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      castMode: 'quick',
      cameraLocked: true,
      volume: 0.6,
      shake: 1,
      overlay: false,
      quality: 'high',
      dynamicResolution: true,
      keys: {},
      minimapSide: 'right',
      hudScale: 1,
      champion: 'juno',
      role: 'low',
      side: 0,
      difficulty: 'adept',
      loadouts: {},
      set: (change) => set(change),
    }),
    {
      name: 'sunderlight.settings',
      version: 2,
      // Until version 2 the performance numbers were always on, now they cover a real match.
      migrate: (saved) => ({ ...(saved as Settings), overlay: false }),
    },
  ),
);
