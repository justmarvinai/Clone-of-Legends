import type { SoundName } from './sounds.ts';

/** Which sound belongs to what, with its loudness. Names come from the content. */
export type Cue = readonly [SoundName, number];

export const casts: Record<string, Cue> = {
  'juno.ricochet': ['ricochet', 0.75],
  'juno.recoil': ['blast', 0.75],
  'juno.canonize': ['cannon', 1],
  'juno.censer': ['smoke', 0.75],
  'brannoch.gate': ['gate', 0.8],
  'brannoch.brace': ['brace', 0.6],
  'brannoch.charge': ['charge', 0.7],
  'brannoch.vice': ['slide', 0.9],
  'ysolde.itemize': ['thrust', 0.7],
  'ysolde.escrow': ['book', 0.7],
  'ysolde.interest': ['tally', 0.6],
  'ysolde.foreclosure': ['seal', 0.95],
  'kessrith.lunge': ['leap', 0.75],
  'kessrith.snuff': ['snuff', 0.7],
  'kessrith.worry': ['worry', 0.8],
  'vespera.stroke': ['ink', 0.7],
  'vespera.full_stop': ['inkRise', 0.6],
  'vespera.strikethrough': ['strike', 0.75],
  'oona.flicker': ['flicker', 0.65],
  'oona.light_the_way': ['lampUp', 0.7],
  'common.recall': ['home', 0.6],
  'common.lantern': ['lantern', 0.6],
  'talisman.cinder_trail': ['fire', 0.8],
  'talisman.shared_breath': ['breath', 0.8],
  'talisman.stoneskin': ['stone', 0.8],
  'talisman.slipstream': ['wind', 0.8],
  'talisman.unbind': ['unbind', 0.7],
  'talisman.waygate': ['door', 0.8],
  'item.glowroot': ['breath', 0.4],
  'item.snuffer': ['lantern', 0.6],
  'item.folding_screen': ['unfold', 0.8],
  'item.shared_umbrella': ['unfold', 0.9],
  'item.pilgrims_kettle': ['lantern', 0.7],
  'item.tether_knot': ['unbind', 0.5],
  'item.marchers_drum': ['drum', 0.8],
};

/** By champion. */
export const taunts: Record<string, Cue> = {
  juno: ['twirl', 0.6],
  brannoch: ['knock', 0.7],
  ysolde: ['counting', 0.6],
  kessrith: ['shake', 0.6],
  vespera: ['crossOut', 0.6],
  oona: ['blowOut', 0.6],
};

/** Sounds of a wind-up. Those of a channel stop when it is broken off. */
export const windups: Record<string, Cue> = {
  'juno.canonize': ['aim', 0.6],
  'kessrith.lights_out': ['growl', 0.6],
  'vespera.final_draft': ['writing', 0.7],
  'oona.festival_night': ['fuse', 0.6],
  'common.recall': ['recall', 0.42],
  'talisman.waygate': ['aim', 0.5],
  'monster.stomp': ['growl', 0.8],
  'monster.sweep': ['growl', 0.9],
  'monster.nightfall': ['roar', 0.6],
  'monster.wings': ['roar', 0.8],
};

export const bursts: Record<string, Cue> = {
  'brannoch.toll': ['toll', 0.7],
  'brannoch.release': ['throwBack', 0.8],
  'brannoch.crash': ['crash', 0.85],
  'brannoch.vice': ['vice', 1],
  'ysolde.collect': ['collect', 0.3],
  'kessrith.lights_out': ['lightsOut', 1],
  'vespera.stop': ['blot', 0.75],
  'vespera.period': ['period', 0.7],
  'vespera.slash': ['strike', 0.6],
  'vespera.final_draft': ['draft', 0.95],
  'oona.relay': ['relay', 0.5],
  'oona.cup': ['cup', 0.6],
  'oona.cup_bright': ['cupBright', 0.7],
  'oona.festival': ['festival', 0.9],
  'monster.stomp': ['stomp', 0.9],
  'monster.sweep': ['sweep', 0.9],
  'monster.nightfall': ['nightfall', 0.9],
  'item.thorns': ['thorns', 0.6],
  'oath.match': ['spark', 0.6],
  'oath.wall': ['stone', 0.9],
};

export const attacks: Record<string, Cue> = {
  'juno.attack': ['shot', 0.55],
  'brannoch.attack': ['bellBlow', 0.6],
  'ysolde.attack': ['rapier', 0.5],
  'kessrith.attack': ['jaws', 0.55],
  'vespera.attack': ['inkFlick', 0.45],
  'oona.attack': ['spit', 0.45],
  'minion.mallet': ['tap', 0.22],
  'minion.seed.dawn': ['seed', 0.16],
  'minion.seed.dusk': ['seed', 0.16],
  'minion.stone.dawn': ['stoneThrow', 0.4],
  'minion.stone.dusk': ['stoneThrow', 0.4],
  'tower.dawn': ['tower', 0.7],
  'tower.dusk': ['tower', 0.7],
  'monster.claw': ['claw', 0.5],
  'monster.dust': ['seed', 0.3],
  'monster.blow': ['blow', 0.8],
};

/** Hits with a sound of their own. */
export const hits: Record<string, Cue> = {
  'talisman.brand': ['brand', 0.9],
  'kessrith.ambush': ['ambush', 0.8],
  'effect.burn': ['fire', 0.12],
  'hearth.burn': ['fire', 0.7],
};

/** Hits that already sound with the attack itself, or that come too often to be heard. */
export const SILENT_HITS = new Set([
  'minion.mallet',
  'minion.seed.dawn',
  'minion.seed.dusk',
  'brannoch.attack',
  'ysolde.attack',
  'ysolde.interest',
  'ysolde.payment',
  'kessrith.attack',
  'kessrith.worry',
  'kessrith.night',
  'vespera.stop',
  'vespera.period',
  'oona.festival',
  'monster.claw',
  'monster.blow',
  'monster.stomp',
  'monster.sweep',
  'monster.nightfall',
  'oath.match',
  'oath.wall',
  'item.thorns',
  'item.thistle',
  'effect.lens',
]);
