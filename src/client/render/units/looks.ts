import type { FigureLook } from './animator.ts';

/** Clips of every figure. The names come from the pose functions in tools/forge/assets. */
const figures: Record<string, FigureLook> = {
  juno: {
    attacks: ['attack1', 'attack2'],
    casts: { Q: 'castQ', W: 'castW', E: 'castE', R: 'castR', B: 'recall' },
  },
  brannoch: {
    attacks: ['attack1', 'attack2'],
    casts: { Q: 'castQ', E: 'castE', R: 'castR', B: 'recall' },
    stances: { 1: 'castW', 2: 'castE' },
  },
};

/** Minions and monsters. Those with a resting clip lie down while nobody bothers them. */
const PLAIN: FigureLook = { attacks: ['attack'], casts: { Q: 'castQ', W: 'castW' }, rest: 'rest' };

export const lookOf = (asset: string): FigureLook => figures[asset] ?? PLAIN;
