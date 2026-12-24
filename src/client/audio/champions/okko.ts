import { bell, hiss, horn, layer, rattle, rise, shot, thud, whoosh } from '../synth.ts';

const IRON = [1, 1.47, 2.09, 2.56, 3.3];

/** Rivets, plates and a boiler that is under more pressure than it should be. */
export const okkoSounds = {
  rivet: layer(
    [shot(0.5, 1001), 0.8, 0],
    [bell(1245, 0.14, IRON), 0.35, 0.01],
    [hiss(0.12, 1003), 0.3, 0.02],
  ),
  reload: layer(
    [thud(0.9, 1005), 0.7, 0],
    [bell(784, 0.25, IRON), 0.4, 0.01],
    [thud(0.7, 1007), 0.6, 0.11],
    [hiss(0.35, 1009), 0.5, 0.12],
  ),
  rivetBreaks: layer(
    [shot(1.3, 1011), 0.8, 0],
    [bell(523, 0.8, IRON), 0.7, 0],
    [bell(1568, 0.3, IRON), 0.3, 0.03],
  ),
  bulkhead: layer(
    [thud(2.3, 1013), 1, 0],
    [bell(196, 1.1, IRON), 0.7, 0],
    [bell(233, 0.7, IRON), 0.35, 0.06],
    [rattle(4, 0.16, 0.7, 1015), 0.4, 0.05],
  ),
  vent: layer([hiss(0.95, 1017), 1, 0], [thud(1.7, 1019), 0.7, 0], [whoosh(0.5, 2400, 1021), 0.5, 0]),
  whistle: layer(
    [horn(784, 0.95, 1.7), 0.6, 0.06],
    [horn(988, 0.95, 1.7), 0.5, 0.06],
    [hiss(1.2, 1023), 0.8, 0],
    [thud(2.1, 1025), 0.8, 0],
  ),
  pressure: layer([rise(262, 784, 0.45, 1027), 0.6, 0], [rattle(7, 0.4, 0.6, 1029), 0.4, 0]),
  bigRivet: layer([shot(1.05, 1031), 1, 0], [bell(622, 0.3, IRON), 0.4, 0], [hiss(0.2, 1033), 0.35, 0.03]),
  /** Okko taps the gauge, listens, and shrugs. It answers with everything it has. */
  underPressure: layer(
    ...[0.42, 0.73, 1.05].map((at, i) => [bell(1319 + i * 60, 0.2, IRON), 0.55, at] as const),
    [hiss(0.3, 1041), 0.25, 1.6],
    [rattle(9, 0.4, 0.7, 1043), 0.4, 2.05],
    [horn(880, 0.42, 1.7), 0.7, 2.1],
    [hiss(0.6, 1045), 0.7, 2.08],
  ),
};
