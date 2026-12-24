import { bell, drip, layer, rise, thud, whoosh } from '../synth.ts';

const COIN = [1, 2.76, 5.4];
/** A coin that spins in the air rings again and again. */
const spin = (pitch: number, count: number, gap: number, from = 0) =>
  Array.from(
    { length: count },
    (_, i) => [bell(pitch * (i % 2 ? 1.03 : 1), 0.22, COIN), 0.4 * 0.86 ** i, from + i * gap] as const,
  );

/** Money and cloth. Heads and tails sound the same: nobody should win by closing the eyes. */
export const nimSounds = {
  flick: layer([bell(2349, 0.16, COIN), 0.5, 0], [whoosh(0.13, 3600, 901), 0.6, 0]),
  toss: layer([whoosh(0.42, 2300, 903), 1, 0], ...spin(1175, 5, 0.06), [thud(0.8, 905), 0.4, 0]),
  callIt: layer(
    [bell(1760, 0.6, COIN), 0.8, 0],
    [whoosh(0.45, 3200, 907), 0.4, 0.03],
    ...spin(1760, 7, 0.075, 0.1),
  ),
  coinLands: layer(
    [thud(2, 909), 1, 0],
    [bell(587, 1, COIN), 0.7, 0],
    [bell(622, 0.5, COIN), 0.3, 0.13],
    [bell(640, 0.4, COIN), 0.2, 0.21],
    [bell(652, 0.3, COIN), 0.14, 0.26],
  ),
  sleight: layer([whoosh(0.28, 3400, 911), 1, 0], [bell(1976, 0.4, COIN), 0.4, 0.05], [drip(0.5), 0.3, 0.02]),
  coinFlips: bell(2637, 0.22, COIN),
  payout: layer(
    [bell(1568, 0.26, COIN), 0.6, 0],
    [bell(2093, 0.3, COIN), 0.55, 0.05],
    [thud(0.6, 913), 0.4, 0],
  ),
  purse: layer(
    [thud(1.2, 915), 0.6, 0],
    ...[1319, 1661, 1480, 1976, 1760, 2217, 1568, 2093].map(
      (pitch, i) => [bell(pitch, 0.24, COIN), 0.5 - i * 0.03, 0.01 + i * 0.037] as const,
    ),
  ),
  doubleOrNothing: layer(
    [rise(392, 1568, 0.5, 917), 0.7, 0],
    [thud(1.8, 919), 0.8, 0.05],
    ...[784, 988, 1175, 1568, 1976].map(
      (pitch, i) => [bell(pitch, 0.7, COIN), 0.45, 0.05 + i * 0.065] as const,
    ),
  ),
  /** Heads: I win. Tails: you lose. */
  headsIWin: layer(
    [bell(1760, 0.5, COIN), 0.6, 0.42],
    [whoosh(0.3, 3000, 921), 0.5, 0.84],
    ...spin(2093, 4, 0.08, 0.86),
    [bell(1319, 0.6, COIN), 0.6, 1.3],
    [bell(1760, 0.8, COIN), 0.5, 2.5],
  ),
};
