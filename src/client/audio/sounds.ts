import { bastianSounds } from './champions/bastian.ts';
import { dunmarrowSounds } from './champions/dunmarrow.ts';
import { nimSounds } from './champions/nim.ts';
import { okkoSounds } from './champions/okko.ts';
import {
  bell,
  CHURCH,
  drip,
  fire,
  growl,
  horn,
  layer,
  type Recipe,
  rise,
  rumble,
  scratch,
  shot,
  thud,
  whoosh,
} from './synth.ts';

const STEEL = [1, 1.31, 1.93, 2.71];
const COIN = [1, 2.76];

/** One entry per sound name. */
export const recipes = {
  shot: shot(0.7, 11),
  ricochet: layer([shot(1, 23), 1, 0], [bell(1480, 0.35, [1, 1.51, 2.73]), 0.22, 0.05]),
  blast: layer([shot(1.6, 31), 1, 0], [whoosh(0.32, 2200, 5), 0.5, 0.03]),
  cannon: layer([shot(2.6, 47), 1, 0], [bell(196, 2.2, CHURCH), 0.5, 0.01]),
  aim: layer([bell(392, 1.1, CHURCH), 0.45, 0], [whoosh(1, 1500, 77), 0.4, 0]),
  smoke: layer([thud(1.1, 13), 0.5, 0], [whoosh(0.9, 1300, 17), 0.8, 0.02]),
  blink: layer([whoosh(0.22, 4200, 3), 0.7, 0], [bell(880, 0.4, [1, 1.5, 2.25]), 0.35, 0.02]),
  hit: thud(0.8, 7),
  hitHeavy: thud(1.6, 9),
  hurt: thud(1.25, 19),
  fall: layer([thud(1.5, 29), 0.8, 0], [whoosh(0.4, 2600, 37), 0.7, 0.04]),
  bolt: layer([bell(311, 0.4, [1, 1.34, 2.1]), 0.5, 0], [whoosh(0.3, 1700, 41), 0.6, 0]),
  bellBlow: layer([thud(1.5, 51), 0.9, 0], [bell(311, 0.55, CHURCH), 0.4, 0.004]),
  gate: layer(
    [thud(2.3, 53), 1, 0],
    [thud(1.1, 57), 0.6, 0.05],
    [bell(466, 0.3, [1, 1.7, 2.9]), 0.22, 0.02],
    [rumble(0.3, 500, 59), 0.35, 0],
  ),
  brace: layer([thud(1.3, 61), 0.8, 0], [bell(587, 0.35, [1, 1.62, 2.6, 3.4]), 0.35, 0.01]),
  throwBack: layer(
    [shot(1.9, 63), 0.6, 0],
    [bell(247, 1, CHURCH), 0.6, 0],
    [whoosh(0.35, 2400, 65), 0.6, 0.02],
  ),
  charge: layer([rumble(0.55, 420, 67), 0.8, 0], [whoosh(0.5, 1500, 69), 0.6, 0]),
  crash: layer([thud(2.4, 71), 1, 0], [bell(392, 0.4, [1, 1.45, 2.3]), 0.3, 0]),
  slide: layer([rumble(0.62, 520, 73), 1, 0], [bell(196, 0.9, CHURCH), 0.25, 0]),
  vice: layer([shot(2.4, 79), 0.7, 0], [thud(2.6, 81), 1, 0], [bell(147, 2.2, CHURCH), 0.7, 0.01]),
  toll: layer([bell(220, 2, CHURCH), 1, 0], [bell(110, 1.6, [1, 2.01]), 0.4, 0]),
  /** Juno throws her rifle up and catches it on target. */
  twirl: layer(
    [whoosh(0.22, 2600, 301), 0.6, 0.42],
    [whoosh(0.2, 3200, 303), 0.5, 0.78],
    [whoosh(0.2, 3000, 305), 0.5, 1.08],
    [thud(0.7, 307), 0.9, 1.34],
    [bell(1480, 0.5, [1, 1.51, 2.73]), 0.3, 1.42],
  ),
  /** Brannoch knocks on his door three times, then his bell asks the enemy in. */
  knock: layer(
    [thud(1.2, 311), 1, 0.52],
    [thud(1.1, 313), 0.9, 0.73],
    [thud(1.3, 317), 1, 0.92],
    [rumble(0.4, 420, 319), 0.4, 1.72],
    [bell(622, 0.8, CHURCH), 0.45, 1.96],
    [bell(622, 0.8, CHURCH), 0.35, 2.2],
  ),
  tap: thud(0.45, 83),
  seed: layer([whoosh(0.12, 2600, 87), 0.6, 0], [thud(0.35, 89), 0.5, 0]),
  tower: layer(
    [bell(294, 0.8, [1, 1.5, 2.25, 3.01]), 0.7, 0],
    [whoosh(0.4, 2100, 91), 0.7, 0],
    [shot(1.1, 93), 0.3, 0],
  ),
  drop: layer([thud(0.7, 97), 0.7, 0], [whoosh(0.25, 1800, 99), 0.4, 0.02]),
  deny: bell(155, 0.14, [1, 1.06]),
  ready: bell(1175, 0.3, [1, 2.01]),
  level: layer([bell(523, 0.9, CHURCH), 0.6, 0], [bell(784, 1, CHURCH), 0.6, 0.09]),
  // Money, trade and signs.
  coin: layer([bell(1760, 0.22, [1, 2.76]), 0.6, 0], [bell(2349, 0.26, [1, 2.76]), 0.5, 0.05]),
  buy: layer(
    [bell(1397, 0.3, [1, 2.76]), 0.5, 0],
    [bell(1865, 0.35, [1, 2.76]), 0.5, 0.06],
    [thud(0.5, 101), 0.4, 0],
  ),
  sell: layer([bell(1865, 0.22, [1, 2.76]), 0.5, 0], [bell(1175, 0.35, [1, 2.76]), 0.5, 0.07]),
  ping: layer([bell(988, 0.6, [1, 2.01, 3.02]), 0.7, 0], [bell(1319, 0.7, [1, 2.01]), 0.5, 0.1]),
  pingDanger: layer([bell(698, 0.35, [1, 1.51, 2.4]), 0.8, 0], [bell(698, 0.5, [1, 1.51, 2.4]), 0.8, 0.16]),
  // Takedowns and news. Major steps upward for the own side, minor steps downward for the other.
  takedown: layer(
    [thud(1.8, 103), 0.7, 0],
    [horn(392, 0.7, 1.4), 0.5, 0.03],
    [bell(784, 1.1, CHURCH), 0.6, 0.05],
    [bell(1175, 1.1, CHURCH), 0.4, 0.14],
  ),
  assist: layer([bell(659, 0.8, CHURCH), 0.5, 0], [bell(988, 0.8, CHURCH), 0.4, 0.08]),
  slain: layer(
    [horn(196, 1.2, 0.7), 0.7, 0],
    [horn(233, 1.2, 0.6), 0.4, 0.02],
    [bell(98, 1.6, CHURCH), 0.6, 0],
  ),
  goodNews: layer(
    [horn(392, 0.5, 1.2), 0.5, 0],
    [horn(523, 0.5, 1.2), 0.5, 0.16],
    [horn(659, 0.95, 1.3), 0.6, 0.32],
  ),
  badNews: layer(
    [horn(311, 0.55, 0.8), 0.6, 0],
    [horn(294, 0.55, 0.8), 0.6, 0.2],
    [horn(233, 1.1, 0.7), 0.7, 0.4],
  ),
  call: layer([horn(294, 0.7), 0.6, 0], [horn(440, 1.3, 1.2), 0.7, 0.32]),
  victory: layer(
    [horn(392, 0.5, 1.4), 0.5, 0],
    [horn(523, 0.5, 1.4), 0.5, 0.24],
    [horn(659, 0.5, 1.4), 0.5, 0.48],
    [horn(784, 2.2, 1.5), 0.7, 0.72],
    [horn(523, 2.2, 1.2), 0.5, 0.72],
    [bell(262, 3, CHURCH), 0.6, 0.72],
  ),
  defeat: layer(
    [horn(294, 0.9, 0.7), 0.6, 0],
    [horn(262, 0.9, 0.7), 0.6, 0.55],
    [horn(220, 2.4, 0.6), 0.8, 1.1],
    [horn(262, 2.4, 0.5), 0.4, 1.1],
    [bell(110, 3, CHURCH), 0.7, 1.1],
  ),
  // Structures.
  crack: layer([thud(2, 107), 0.8, 0], [rumble(0.4, 700, 109), 0.6, 0.02]),
  collapse: layer(
    [bell(523, 0.7, [1, 1.45, 2.3]), 0.4, 0],
    [rumble(1.7, 380, 113), 0.9, 0.1],
    [thud(2.8, 127), 1, 1.12],
    [shot(3, 131), 0.5, 1.12],
  ),
  extinguish: layer([bell(330, 2, CHURCH), 0.7, 0], [whoosh(1.1, 900, 137), 0.7, 0], [thud(2, 139), 0.6, 0]),
  relight: layer([rise(262, 1047, 1.2, 149), 0.6, 0], [bell(1047, 1.4, CHURCH), 0.6, 1]),
  // The way home and travelling.
  recall: rise(196, 784, 7, 151),
  home: layer([bell(784, 1, CHURCH), 0.6, 0], [whoosh(0.5, 3200, 157), 0.6, 0]),
  // Talismans and items.
  fire: fire(0.9, 163),
  breath: layer(
    [bell(659, 1, [1, 2, 3]), 0.5, 0],
    [bell(880, 1, [1, 2, 3]), 0.5, 0.1],
    [whoosh(0.6, 1900, 167), 0.4, 0],
  ),
  stone: layer([thud(1.9, 173), 0.8, 0], [rumble(0.3, 600, 179), 0.5, 0]),
  wind: whoosh(1.3, 2600, 181),
  unbind: layer([bell(1319, 0.5, [1, 1.7, 2.9]), 0.6, 0], [whoosh(0.3, 3600, 191), 0.5, 0]),
  door: layer([thud(1.6, 193), 0.6, 0], [rise(392, 988, 0.7, 197), 0.6, 0.05]),
  brand: layer([shot(1.8, 199), 0.7, 0], [bell(147, 1.3, CHURCH), 0.8, 0], [fire(0.6, 211), 0.6, 0.02]),
  unfold: layer([whoosh(0.25, 2400, 223), 0.8, 0], [thud(0.9, 227), 0.7, 0.14]),
  drum: layer([thud(2.6, 229), 1, 0], [thud(2.2, 233), 0.8, 0.17], [thud(2.7, 239), 1, 0.34]),
  lantern: layer([thud(0.6, 241), 0.5, 0], [bell(1047, 0.5, [1, 2.4]), 0.4, 0.03]),
  thorns: layer([whoosh(0.18, 4200, 251), 0.7, 0], [thud(0.7, 257), 0.6, 0.02]),
  spark: layer([shot(0.9, 263), 0.6, 0], [fire(0.4, 269), 0.6, 0]),
  // Creatures.
  claw: layer([whoosh(0.13, 3600, 271), 0.7, 0], [thud(0.8, 277), 0.8, 0.04]),
  blow: layer([whoosh(0.2, 1200, 281), 0.5, 0], [thud(2.6, 283), 1, 0.05]),
  stomp: layer([thud(3, 293), 1, 0], [rumble(0.7, 300, 307), 0.8, 0]),
  sweep: layer([whoosh(0.4, 1500, 311), 0.9, 0], [thud(2.4, 313), 0.8, 0.12]),
  nightfall: layer([bell(131, 1.4, [1, 1.41, 2.24, 2.8]), 0.8, 0], [whoosh(0.6, 700, 317), 0.8, 0]),
  growl: growl(62, 0.9, 331),
  roar: layer([growl(48, 1.7, 337), 1, 0], [rumble(1.4, 260, 347), 0.5, 0.05]),
  // Ysolde: steel, paper and coins.
  rapier: layer(
    [whoosh(0.11, 5200, 401), 0.6, 0],
    [bell(2093, 0.22, STEEL), 0.4, 0.02],
    [thud(0.6, 403), 0.35, 0.03],
  ),
  thrust: layer(
    [whoosh(0.16, 4200, 407), 0.9, 0],
    [bell(1661, 0.35, STEEL), 0.45, 0.03],
    [thud(0.9, 409), 0.4, 0.04],
  ),
  collect: layer([bell(1245, 0.2, COIN), 0.6, 0], [bell(1661, 0.22, COIN), 0.5, 0.045]),
  book: layer(
    [thud(0.8, 419), 0.6, 0],
    [whoosh(0.16, 3600, 421), 0.6, 0.05],
    [whoosh(0.14, 4200, 431), 0.5, 0.15],
    [whoosh(0.13, 4600, 433), 0.4, 0.24],
    [bell(523, 0.7, [1, 1.5, 2]), 0.3, 0.02],
  ),
  tally: layer(
    [scratch(0.2, 2, 439), 0.8, 0],
    [bell(1397, 0.4, COIN), 0.4, 0.14],
    [bell(1865, 0.4, COIN), 0.35, 0.2],
  ),
  seal: layer(
    [thud(2.2, 443), 1, 0],
    [bell(147, 1.4, CHURCH), 0.6, 0.01],
    [bell(1245, 0.5, COIN), 0.25, 0.08],
    [scratch(0.24, 1, 449), 0.4, 0],
  ),
  /** Ysolde bows, points her blade and counts what is missing. */
  counting: layer(
    [bell(1865, 0.6, STEEL), 0.5, 0.82],
    [whoosh(0.2, 3800, 457), 0.6, 0.72],
    ...[1.24, 1.48, 1.72, 1.96, 2.2].map((at, i) => [bell(1245 + i * 104, 0.24, COIN), 0.5, at] as const),
  ),
  // Kessrith: jaws, embers and a rattling handle.
  jaws: layer(
    [growl(96, 0.24, 461), 0.5, 0],
    [thud(0.9, 463), 0.8, 0.05],
    [bell(740, 0.12, [1, 1.7, 2.9]), 0.12, 0.05],
  ),
  leap: layer([growl(88, 0.42, 467), 0.8, 0], [whoosh(0.32, 1900, 479), 0.7, 0.04]),
  snuff: layer(
    [whoosh(0.5, 2300, 487), 0.7, 0],
    [bell(262, 0.8, [1, 1.19, 2.4]), 0.35, 0.04],
    [thud(0.8, 491), 0.4, 0],
  ),
  worry: layer(
    [growl(80, 0.8, 499), 1, 0],
    [thud(0.9, 503), 0.5, 0.06],
    [thud(0.9, 509), 0.5, 0.31],
    [thud(1, 521), 0.5, 0.56],
    [bell(880, 0.16, [1, 1.62, 2.7]), 0.16, 0.2],
    [bell(932, 0.16, [1, 1.62, 2.7]), 0.16, 0.45],
  ),
  ambush: layer(
    [growl(70, 0.35, 523), 0.7, 0],
    [thud(1.9, 541), 1, 0.02],
    [bell(220, 0.6, [1, 1.41, 2.24]), 0.4, 0.02],
  ),
  lightsOut: layer(
    [bell(110, 1.8, [1, 1.41, 2.24, 2.8]), 0.8, 0],
    [whoosh(0.9, 800, 547), 0.9, 0],
    [growl(52, 1.2, 557), 0.6, 0.1],
  ),
  /** Kessrith shakes itself until its handle rattles, then clacks its teeth. */
  shake: layer(
    ...[0.3, 0.42, 0.54, 0.66, 0.78, 0.9, 1.02].map(
      (at, i) => [bell(i % 2 ? 1047 : 932, 0.2, [1, 1.62, 2.7]), 0.4, at] as const,
    ),
    [whoosh(0.9, 1500, 563), 0.7, 0.24],
    [thud(0.7, 569), 1, 1.76],
    [thud(0.7, 571), 1, 1.99],
    [growl(90, 0.35, 577), 0.4, 1.95],
  ),
  // Vespera: ink and a pen.
  inkFlick: layer([whoosh(0.12, 4400, 587), 0.6, 0], [drip(0.7), 0.6, 0.03]),
  ink: layer([scratch(0.16, 1, 593), 0.5, 0], [whoosh(0.3, 3000, 599), 0.8, 0], [drip(1.1), 0.7, 0.04]),
  inkRise: layer([drip(0.6), 0.6, 0], [drip(0.9), 0.6, 0.07], [whoosh(0.5, 1500, 601), 0.7, 0.05]),
  blot: layer([thud(2, 607), 0.9, 0], [drip(2), 0.8, 0], [drip(0.8), 0.4, 0.09], [drip(0.6), 0.3, 0.15]),
  period: layer([thud(1.1, 613), 0.7, 0], [bell(1568, 0.45, [1, 1.5, 2.24]), 0.5, 0], [drip(0.8), 0.5, 0.03]),
  strike: layer(
    [scratch(0.26, 1, 617), 1, 0],
    [whoosh(0.3, 4200, 619), 0.7, 0],
    [bell(1175, 0.5, STEEL), 0.2, 0.05],
  ),
  writing: layer([scratch(0.45, 4, 631), 1, 0], [bell(659, 0.6, [1, 1.5]), 0.25, 0]),
  draft: layer(
    [thud(1.8, 641), 0.7, 0],
    [bell(330, 1.6, CHURCH), 0.6, 0],
    [bell(494, 1.6, CHURCH), 0.45, 0.04],
    [whoosh(0.6, 2800, 643), 0.7, 0],
    [drip(1.6), 0.5, 0.03],
  ),
  /** Vespera strikes somebody out with one stroke. */
  crossOut: layer(
    [whoosh(0.3, 2800, 647), 0.4, 0.4],
    [scratch(0.36, 1, 653), 1, 0.72],
    [drip(0.8), 0.7, 1.1],
    [drip(1), 0.6, 1.9],
  ),
  // Oona: small flames and glass.
  spit: layer([fire(0.22, 659), 0.6, 0], [bell(1319, 0.2, [1, 2.4]), 0.25, 0]),
  flicker: layer(
    [rise(660, 1320, 0.2, 661), 0.5, 0],
    [fire(0.35, 673), 0.7, 0.02],
    [whoosh(0.25, 3000, 677), 0.5, 0],
  ),
  relay: layer([bell(1568, 0.4, [1, 2.4, 3.1]), 0.6, 0], [fire(0.25, 683), 0.5, 0]),
  lampUp: layer(
    [thud(1, 691), 0.7, 0],
    [bell(880, 0.7, [1, 2.4]), 0.45, 0.04],
    [bell(1319, 0.8, [1, 2.4]), 0.4, 0.12],
  ),
  cup: layer(
    [bell(784, 0.7, [1, 2, 3]), 0.5, 0],
    [bell(988, 0.7, [1, 2, 3]), 0.45, 0.06],
    [fire(0.3, 701), 0.3, 0],
  ),
  cupBright: layer(
    [bell(784, 0.9, [1, 2, 3]), 0.5, 0],
    [bell(988, 0.9, [1, 2, 3]), 0.45, 0.06],
    [bell(1319, 1, [1, 2, 3]), 0.45, 0.12],
    [fire(0.4, 709), 0.35, 0],
  ),
  fuse: layer([fire(0.5, 719), 0.8, 0], [rise(392, 1175, 0.5, 727), 0.7, 0]),
  festival: layer(
    [shot(1.5, 733), 0.7, 0],
    [shot(0.6, 739), 0.35, 0.16],
    [shot(0.5, 743), 0.3, 0.27],
    [shot(0.5, 751), 0.28, 0.41],
    [bell(523, 1.6, CHURCH), 0.5, 0],
    [bell(784, 1.6, CHURCH), 0.45, 0.06],
    [bell(1047, 1.6, CHURCH), 0.4, 0.12],
    [fire(0.9, 757), 0.4, 0.1],
  ),
  /** Oona wags her finger, then blows somebody's light out. */
  blowOut: layer(
    ...[0.42, 0.7, 0.98, 1.26].map((at, i) => [bell(i % 2 ? 1319 : 1175, 0.2, [1, 2.4]), 0.3, at] as const),
    [whoosh(0.55, 2000, 761), 1, 1.68],
    [bell(392, 0.7, [1, 1.19, 2.4]), 0.25, 2.12],
  ),
  stoneThrow: layer([whoosh(0.3, 900, 349), 0.7, 0], [thud(1.1, 353), 0.5, 0]),
  ...dunmarrowSounds,
  ...nimSounds,
  ...okkoSounds,
  ...bastianSounds,
} satisfies Record<string, Recipe>;

export type SoundName = keyof typeof recipes;
