import { emptyStats, type UnitDef } from '../../../sim/core/defs.ts';
import { blink } from '../../talismans/blink.ts';
import { graveGoods, graveRake, musterTheDead, stateFuneral } from './abilities.ts';
import { barrows, mound } from './barrows.ts';

/** Dunmarrow, the Buried King. Kit: docs/CHAMPIONS.md, number 6. */
export const dunmarrow: UnitDef = {
  id: 'dunmarrow',
  kind: 'champion',
  radius: 1,
  height: 3.2,
  base: {
    ...emptyStats(),
    health: 690,
    healthRegen: 1.8,
    mana: 310,
    manaRegen: 1.7,
    attack: 64,
    armor: 35,
    resist: 32,
    attackSpeed: 0.65,
    range: 1.6,
    moveSpeed: 5.4,
  },
  growth: {
    health: 106,
    healthRegen: 0.18,
    mana: 40,
    manaRegen: 0.11,
    attack: 3.6,
    armor: 4.4,
    resist: 2,
    attackSpeed: 0.022,
  },
  attack: { windup: 0.28, projectileSpeed: 0, visual: 'dunmarrow.attack' },
  abilities: { Q: graveRake, W: musterTheDead, E: graveGoods, R: stateFuneral, D: blink },
  passive: barrows,
  respawn: 4,
};

/** A mound with a stone door. Nobody can hurt it, but enemies can trample it down. */
export const barrow: UnitDef = {
  id: 'dunmarrow.barrow',
  kind: 'ward',
  radius: 0.9,
  height: 1.4,
  base: { ...emptyStats(), health: 1 },
  growth: {},
  attack: null,
  abilities: {},
  passive: mound,
  anchored: true,
  brittle: true,
  sight: 0,
};
