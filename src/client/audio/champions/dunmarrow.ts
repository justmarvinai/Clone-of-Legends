import { bell, CHURCH, hiss, layer, rattle, rumble, scratch, shot, thud, whoosh } from '../synth.ts';

/** Earth, old bells and bones that have been lying for a while. */
export const dunmarrowSounds = {
  spade: layer(
    [whoosh(0.2, 1500, 801), 0.6, 0],
    [thud(1.7, 803), 0.9, 0.04],
    [scratch(0.14, 1, 805), 0.3, 0.02],
  ),
  rake: layer(
    [scratch(0.3, 3, 807), 0.6, 0],
    [rumble(0.42, 620, 809), 1, 0],
    [thud(1.5, 811), 0.7, 0.24],
    [bell(196, 0.7, CHURCH), 0.25, 0],
  ),
  muster: layer(
    [bell(147, 1.3, CHURCH), 0.6, 0],
    [thud(1.8, 813), 0.8, 0],
    [rattle(11, 0.75, 1.1, 815), 0.75, 0.05],
  ),
  graveOpens: layer(
    [thud(1.6, 817), 0.7, 0],
    [bell(294, 0.9, CHURCH), 0.45, 0.02],
    [rumble(0.3, 500, 819), 0.4, 0],
  ),
  graveGoods: layer(
    [bell(1175, 0.35, [1, 2.76]), 0.5, 0],
    [bell(1568, 0.35, [1, 2.76]), 0.45, 0.07],
    [bell(1397, 0.4, [1, 2.76]), 0.45, 0.13],
    [bell(196, 1.1, CHURCH), 0.5, 0],
  ),
  mound: layer([rumble(0.45, 420, 821), 0.9, 0], [thud(1.3, 823), 0.6, 0.12]),
  caveIn: layer(
    [thud(2, 825), 0.9, 0],
    [rumble(0.5, 520, 827), 0.8, 0.02],
    [rattle(7, 0.4, 1.3, 829), 0.4, 0.1],
  ),
  knell: layer([bell(98, 1.4, CHURCH), 0.9, 0], [rumble(0.5, 260, 831), 0.5, 0]),
  funeral: layer(
    [shot(2, 833), 0.5, 0],
    ...[0, 0.03, 0.065, 0.1].map((at, i) => [thud(2.4 - i * 0.3, 835 + i * 2), 0.8, at] as const),
    [bell(131, 2.2, CHURCH), 0.8, 0.02],
    [rumble(0.7, 340, 843), 0.7, 0],
  ),
  /** Dunmarrow knocks on his own back. Somebody knocks back. */
  nobodyHome: layer(
    ...[0.46, 0.73, 1].map((at, i) => [thud(1, 851 + i * 2), 0.9, at] as const),
    ...[1.17, 1.31, 1.45].map((at, i) => [rattle(2, 0.05, 1.8, 857 + i * 2), 0.6, at] as const),
    [bell(147, 1.2, CHURCH), 0.45, 1.95],
    [hiss(0.4, 863), 0.12, 1.5],
  ),
};
