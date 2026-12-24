import { STANCE as OKKO } from '../../../content/champions/okko/abilities.ts';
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
  ysolde: {
    attacks: ['attack1', 'attack2'],
    casts: { Q: 'castQ', E: 'castE', R: 'castR', B: 'recall' },
    stances: { 1: 'castW' },
  },
  kessrith: {
    attacks: ['attack1', 'attack2'],
    casts: { Q: 'castQ', E: 'castE', R: 'castR', B: 'recall' },
    stances: { 1: 'snuffed', 2: 'worry' },
    flame: [1],
  },
  vespera: {
    attacks: ['attack1', 'attack2'],
    casts: { Q: 'castQ', W: 'castW', E: 'castE', R: 'castR', B: 'recall' },
  },
  oona: {
    attacks: ['attack1', 'attack2'],
    casts: { Q: 'castQ', W: 'castW', E: 'castE', R: 'castR', B: 'recall' },
    flame: [],
  },
  dunmarrow: {
    attacks: ['attack1', 'attack2'],
    casts: { Q: 'castQ', W: 'castW', E: 'castE', R: 'castR', B: 'recall' },
  },
  nim: {
    attacks: ['attack1', 'attack2'],
    casts: { Q: 'castQ', W: 'castW', E: 'castE', R: 'castR', B: 'recall' },
  },
  okko: {
    attacks: ['attack1', 'attack2'],
    casts: { Q: 'castQ', W: 'castW', E: 'castE', R: 'castR', B: 'recall' },
    stances: { [OKKO.launch]: 'launch' },
    strafes: [OKKO.launch],
  },
  bastian: {
    attacks: ['attack1', 'attack2'],
    casts: { Q: 'castQ', W: 'castW', E: 'castE', R: 'castR', B: 'recall' },
  },
};

/** Minions and monsters. Those with a resting clip lie down while nobody bothers them. */
const PLAIN: FigureLook = { attacks: ['attack'], casts: { Q: 'castQ', W: 'castW' }, rest: 'rest' };

export const lookOf = (asset: string): FigureLook => figures[asset] ?? PLAIN;
