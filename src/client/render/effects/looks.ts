import type { Rgba } from './particles.ts';

/** Colours and sizes of everything that flies, one entry per visual name used by the content. */
export interface ShotLook {
  color: Rgba;
  /** Width of the trace. */
  width: number;
  /** Longest trace in units. */
  tail: number;
  /** Seconds the trace stays after the shot has ended. */
  linger: number;
}

export const GOLD: Rgba = [1, 0.72, 0.28, 1];
export const EMBER: Rgba = [1, 0.42, 0.14, 1];
export const INCENSE: Rgba = [0.83, 0.79, 0.72, 0.62];
export const VIOLET: Rgba = [0.62, 0.45, 1, 1];

export const shotLooks: Record<string, ShotLook> = {
  'juno.attack': { color: [1, 0.66, 0.26, 1], width: 0.26, tail: 2.6, linger: 0.08 },
  'juno.ricochet': { color: [1, 0.5, 0.16, 1], width: 0.5, tail: 4.5, linger: 0.16 },
  'juno.recoil': { color: [1, 0.6, 0.22, 1], width: 1.1, tail: 2.6, linger: 0.12 },
  'juno.canonize': { color: [1, 0.8, 0.42, 1], width: 1.5, tail: 30, linger: 0.5 },
  'straw.bolt': { color: [0.6, 0.42, 1, 1], width: 1.1, tail: 2.4, linger: 0.1 },
};

export const fallbackLook: ShotLook = { color: [1, 1, 1, 1], width: 0.3, tail: 2, linger: 0.1 };

/** Height above the ground at which shots travel. */
export const SHOT_HEIGHT = 1.45;
