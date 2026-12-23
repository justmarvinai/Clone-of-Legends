import type { Rgba } from './particles.ts';

/** Colours and sizes of everything that flies, one entry per visual name used by the content. */
export interface ShotLook {
  /** Colours above 1 are light sources: they glow. */
  color: Rgba;
  /** Width of the trace. */
  width: number;
  /** Longest trace in units. */
  tail: number;
  /** Seconds the trace stays after the shot has ended. */
  linger: number;
  /** Size of the glowing ball at the tip, for slow shots that want to be dodged or watched. */
  orb?: number;
}

export const GOLD: Rgba = [2.6, 1.7, 0.6, 1];
export const EMBER: Rgba = [2.4, 0.8, 0.2, 1];
export const BRASS: Rgba = [2.4, 1.6, 0.55, 1];
export const DAYLIGHT: Rgba = [3, 2.1, 0.9, 1];
export const NIGHTLIGHT: Rgba = [1.3, 0.8, 3, 1];
export const INCENSE: Rgba = [0.86, 0.82, 0.78, 0.6];
export const DUST: Rgba = [0.78, 0.66, 0.5, 0.5];
export const WOOD: Rgba = [0.42, 0.24, 0.12, 1];

export const shotLooks: Record<string, ShotLook> = {
  'juno.attack': { color: [2.2, 1.3, 0.45, 1], width: 0.34, tail: 3.2, linger: 0.08 },
  'juno.ricochet': { color: [2.6, 1.1, 0.3, 1], width: 0.66, tail: 5.5, linger: 0.18 },
  'juno.recoil': { color: [2.2, 1.1, 0.36, 1], width: 1.1, tail: 2.8, linger: 0.12 },
  'juno.canonize': { color: [3, 2.1, 1, 1], width: 1.3, tail: 34, linger: 0.55 },
  'minion.seed.dawn': { color: [2.2, 1.4, 0.5, 1], width: 0.14, tail: 0.9, linger: 0.06, orb: 0.34 },
  'minion.seed.dusk': { color: [1, 0.8, 2.6, 1], width: 0.14, tail: 0.9, linger: 0.06, orb: 0.34 },
  'tower.dawn': { color: DAYLIGHT, width: 0.5, tail: 3.4, linger: 0.16, orb: 1.5 },
  'tower.dusk': { color: NIGHTLIGHT, width: 0.5, tail: 3.4, linger: 0.16, orb: 1.5 },
};

export const fallbackLook: ShotLook = { color: [2, 2, 2, 1], width: 0.3, tail: 2, linger: 0.1 };

/** Colour of the sparks when something without a shot hits. */
export const hitColors: Record<string, Rgba> = {
  'brannoch.attack': BRASS,
  'brannoch.toll': [2.6, 2, 1, 1],
  'brannoch.gate': [1.4, 0.9, 0.4, 1],
  'brannoch.release': [2.6, 1.8, 0.7, 1],
  'brannoch.charge': [2, 1.5, 0.9, 1],
  'brannoch.vice': [2.4, 1.5, 0.5, 1],
  'minion.mallet': [1.1, 0.9, 0.6, 1],
};

/** Height above the ground at which shots travel. */
export const SHOT_HEIGHT = 1.35;
