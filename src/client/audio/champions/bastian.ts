import { bell, bleat, horn, layer, rattle, rumble, shot, thud, whoosh } from '../synth.ts';

const CRYSTAL = [1, 2, 3.01, 4.17];

/** Boulders on the move, crystal, and what boulders say when they think that they are sheep. */
export const bastianSounds = {
  staff: layer(
    [whoosh(0.18, 2200, 1101), 0.7, 0],
    [thud(1.2, 1103), 0.8, 0.05],
    [bell(1047, 0.35, CRYSTAL), 0.3, 0.05],
  ),
  sendThem: layer(
    [bleat(233, 0.42, 1105), 0.55, 0.02],
    [rattle(8, 0.55, 1.9, 1107), 0.9, 0],
    [rumble(0.6, 420, 1109), 0.6, 0],
  ),
  sheepBreaks: layer(
    [shot(0.8, 1111), 0.5, 0],
    [thud(1.3, 1113), 0.8, 0],
    [rattle(6, 0.3, 1.2, 1115), 0.5, 0.03],
    [bell(1319, 0.5, CRYSTAL), 0.4, 0],
  ),
  sheepReturns: layer([rattle(4, 0.24, 1.5, 1117), 0.5, 0], [bleat(294, 0.3, 1119), 0.5, 0.16]),
  gather: layer(
    [bell(784, 0.8, CRYSTAL), 0.5, 0],
    [bell(1175, 0.8, CRYSTAL), 0.4, 0.07],
    [bleat(262, 0.36, 1121), 0.4, 0.06],
    [rattle(6, 0.35, 1.7, 1123), 0.4, 0],
  ),
  crook: layer(
    [whoosh(0.34, 1900, 1125), 1, 0],
    [bell(988, 0.6, CRYSTAL), 0.45, 0.06],
    [thud(1.3, 1127), 0.6, 0.05],
  ),
  herdCall: layer(
    [horn(196, 0.75, 1.1), 0.8, 0],
    [horn(294, 0.7, 1), 0.45, 0.06],
    [rumble(0.7, 240, 1129), 0.5, 0.05],
  ),
  stampede: layer(
    [rumble(2.1, 330, 1131), 1, 0],
    [rattle(34, 2, 2.4, 1133), 0.9, 0.02],
    [bleat(208, 0.5, 1135), 0.3, 0.1],
    [bleat(262, 0.42, 1137), 0.26, 0.5],
    [bleat(233, 0.46, 1139), 0.24, 0.95],
    [bell(147, 1.6, CRYSTAL), 0.5, 0],
  ),
  /** Bastian counts his sheep until he falls asleep over it. */
  countingSheep: layer(
    ...[0.52, 0.94, 1.36].map((at, i) => [bleat(262 + i * 20, 0.3, 1141 + i * 2), 0.6, at] as const),
    [whoosh(0.7, 500, 1147), 0.6, 2.2],
    [bleat(330, 0.4, 1149), 0.9, 3.05],
    [bell(1047, 0.5, CRYSTAL), 0.3, 3.1],
  ),
};
