import type { FigureLook } from './animator.ts';

/** Clips of every champion. The names come from the pose functions in tools/forge/assets. */
export const champions: Record<string, FigureLook> = {
  juno: {
    attacks: ['attack1', 'attack2'],
    casts: { Q: 'castQ', W: 'castW', E: 'castE', R: 'castR' },
  },
  brannoch: {
    attacks: ['attack1', 'attack2'],
    casts: { Q: 'castQ', E: 'castE', R: 'castR' },
    stances: { 1: 'castW', 2: 'castE' },
  },
};

export const MINION: FigureLook = { attacks: ['attack'] };
