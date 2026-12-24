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
  /** Loses dark drops on its way. */
  drops?: Rgba;
  /** Flies in an arc this high above the straight line and looks like a stone. */
  arc?: number;
}

export const GOLD: Rgba = [2.6, 1.7, 0.6, 1];
export const EMBER: Rgba = [2.4, 0.8, 0.2, 1];
export const BRASS: Rgba = [2.4, 1.6, 0.55, 1];
export const DAYLIGHT: Rgba = [3, 2.1, 0.9, 1];
export const NIGHTLIGHT: Rgba = [1.3, 0.8, 3, 1];
export const INCENSE: Rgba = [0.86, 0.82, 0.78, 0.6];
export const DUST: Rgba = [0.78, 0.66, 0.5, 0.5];
/** Vespera writes with this. The light around it is what one sees at dusk. */
export const INK: Rgba = [0.055, 0.03, 0.11, 0.96];
export const INKLIGHT: Rgba = [1.15, 0.55, 2.5, 1];
/** Seals of the ledger, and the edge of a thin sword. */
export const WAX: Rgba = [2.5, 0.36, 0.3, 1];
export const STEEL: Rgba = [1.5, 1.8, 2.3, 1];
/** Light of candles and paper lamps. */
export const CANDLE: Rgba = [2.7, 1.35, 0.42, 1];
export const WOOD: Rgba = [0.42, 0.24, 0.12, 1];

export const shotLooks: Record<string, ShotLook> = {
  'juno.attack': { color: [2.2, 1.3, 0.45, 1], width: 0.34, tail: 3.2, linger: 0.08 },
  'juno.ricochet': { color: [2.6, 1.1, 0.3, 1], width: 0.66, tail: 5.5, linger: 0.18 },
  'juno.recoil': { color: [2.2, 1.1, 0.36, 1], width: 1.1, tail: 2.8, linger: 0.12 },
  'okko.attack': { color: [3, 1.2, 0.35, 1], width: 0.36, tail: 2.6, linger: 0.08 },
  'okko.launch': { color: [3, 1.25, 0.35, 1], width: 1.15, tail: 6, linger: 0.22, orb: 0.55 },
  'juno.canonize': { color: [3, 2.1, 1, 1], width: 1.3, tail: 34, linger: 0.55 },
  'vespera.attack': { color: INKLIGHT, width: 0.26, tail: 1.8, linger: 0.1, orb: 0.36, drops: INK },
  'vespera.stroke': { color: INKLIGHT, width: 1.05, tail: 5, linger: 0.2, drops: INK },
  'oona.attack': { color: CANDLE, width: 0.24, tail: 1.5, linger: 0.1, orb: 0.46 },
  'oona.flicker': { color: [3, 1.6, 0.5, 1], width: 0.6, tail: 3.4, linger: 0.16, orb: 1.15 },
  'minion.seed.dawn': { color: [2.2, 1.4, 0.5, 1], width: 0.14, tail: 0.9, linger: 0.06, orb: 0.34 },
  'minion.seed.dusk': { color: [1, 0.8, 2.6, 1], width: 0.14, tail: 0.9, linger: 0.06, orb: 0.34 },
  'minion.stone.dawn': { color: [1.6, 1, 0.4, 0.7], width: 0.3, tail: 1.6, linger: 0.05, arc: 1.9 },
  'minion.stone.dusk': { color: [0.8, 0.6, 1.8, 0.7], width: 0.3, tail: 1.6, linger: 0.05, arc: 1.9 },
  'monster.dust': { color: [1.8, 1.7, 0.9, 1], width: 0.2, tail: 1.2, linger: 0.15, orb: 0.5 },
  'item.splinter': { color: [2, 1.5, 0.8, 1], width: 0.42, tail: 3, linger: 0.12 },
  'tower.dawn': { color: DAYLIGHT, width: 0.5, tail: 3.4, linger: 0.16, orb: 1.5 },
  'tower.dusk': { color: NIGHTLIGHT, width: 0.5, tail: 3.4, linger: 0.16, orb: 1.5 },
};

export const fallbackLook: ShotLook = { color: [2, 2, 2, 1], width: 0.3, tail: 2, linger: 0.1 };

/** Sparks of a hit that comes without a shot. */
export interface HitLook {
  color: Rgba;
  /** 1 is the blow of a champion. Burning and other small pricks stay small, so that fights remain readable. */
  size: number;
  /** Three slashes instead of a star. */
  claws?: boolean;
}

const hit = (color: Rgba, size = 1, claws = false): HitLook => ({ color, size, claws });

export const hitLooks: Record<string, HitLook> = {
  'brannoch.attack': hit(BRASS),
  'brannoch.toll': hit([2.6, 2, 1, 1]),
  'brannoch.gate': hit([1.4, 0.9, 0.4, 1]),
  'brannoch.release': hit([2.6, 1.8, 0.7, 1]),
  'brannoch.charge': hit([2, 1.5, 0.9, 1]),
  'brannoch.vice': hit([2.4, 1.5, 0.5, 1]),
  'ysolde.attack': hit(STEEL),
  'ysolde.itemize': hit(STEEL, 1.1),
  'ysolde.crosscut': hit([2.6, 1.1, 0.8, 1], 1.5),
  'ysolde.interest': hit(GOLD, 0.7),
  'ysolde.foreclosure': hit(WAX, 1.7),
  'ysolde.payment': hit(WAX, 0.35),
  'kessrith.attack': hit([2.3, 1.5, 0.9, 1], 0.9, true),
  'kessrith.lunge': hit(EMBER, 1.3, true),
  'kessrith.ambush': hit([1.2, 0.9, 2.6, 1], 1.4, true),
  'kessrith.worry': hit([2.3, 1.3, 0.8, 1], 1, true),
  'kessrith.night': hit([1.2, 0.9, 2.6, 1], 0.6),
  'vespera.stop': hit(INKLIGHT, 1.2),
  'vespera.strike': hit(INKLIGHT, 1.2),
  'vespera.period': hit(INKLIGHT, 1.6),
  'oona.festival': hit(CANDLE, 1.2),
  'dunmarrow.attack': hit([1.6, 2.4, 1.7, 1], 1, true),
  'dunmarrow.rake': hit([0.8, 2.6, 1.6, 1], 1.1),
  'dunmarrow.column': hit([0.8, 2.6, 1.6, 1], 1.2),
  'dunmarrow.tomb': hit([0.8, 2.6, 1.6, 1], 1.5),
  'nim.attack': hit(GOLD, 0.9),
  'nim.toss_heads': hit(GOLD, 1.3),
  'nim.toss_tails': hit([1, 1.7, 2.8, 1], 1.3),
  'nim.toss_both': hit(GOLD, 1.5),
  'nim.landed': hit(GOLD, 1.3),
  'nim.pays': hit([2.9, 2.1, 0.8, 1], 0.9),
  'nim.purse': hit(GOLD, 1.2),
  'okko.attack': hit([3, 1.2, 0.35, 1], 0.8),
  'okko.rivet': hit([3, 1.1, 0.25, 1], 1.8),
  'okko.vent': hit([2.2, 1.9, 1.6, 1], 1.2),
  'okko.launch': hit([3, 1.25, 0.35, 1], 1.4),
  'bastian.attack': hit([2.7, 1.1, 1.8, 1]),
  'bastian.sheep': hit([2.2, 1.4, 1.7, 1], 1.4),
  'bastian.crook': hit([2.7, 0.8, 1.6, 1], 1.3),
  'bastian.herd': hit([2.2, 1.4, 1.7, 1], 1.7),
  'minion.mallet': hit([1.1, 0.9, 0.6, 1], 0.5),
  'monster.claw': hit([2.4, 1.6, 1.1, 1], 0.8, true),
  'monster.blow': hit([1.9, 1.4, 0.9, 1], 1.4),
  'monster.stomp': hit([1.8, 1.4, 0.9, 1]),
  'monster.sweep': hit([1.8, 1.4, 0.9, 1], 1.2),
  'monster.nightfall': hit(NIGHTLIGHT, 1.2),
  'hearth.burn': hit([3, 1.6, 0.5, 1], 1.4),
  'effect.burn': hit(EMBER, 0.4),
  'effect.lens': hit([2.4, 2.4, 2.8, 1], 0.6),
  'oath.eye': hit([1.8, 2.2, 2.8, 1], 0.8),
  'oath.match': hit(EMBER, 0.9),
  'oath.wall': hit([1.9, 1.5, 1, 1], 0.9),
  'talisman.brand': hit([3, 2.8, 2.4, 1], 2),
  'item.tally': hit([2.6, 1.4, 0.5, 1], 0.8),
  'item.twin': hit([2.4, 1.8, 1, 1], 0.7, true),
  'item.needle': hit([2.4, 2.2, 1.8, 1], 0.6),
  'item.thorns': hit([1.2, 2, 0.6, 1], 0.8),
  'item.kiln': hit(EMBER, 0.6),
  'item.thistle': hit([1.3, 2, 0.7, 1], 0.5),
  'item.lullaby': hit([1.6, 1.9, 2.6, 1], 0.6),
};

/** Height above the ground at which shots travel. */
export const SHOT_HEIGHT = 1.35;
