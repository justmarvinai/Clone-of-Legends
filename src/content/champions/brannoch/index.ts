import { emptyStats, type UnitDef } from '../../../sim/core/defs.ts';
import { blink } from '../../talismans/blink.ts';
import { barredWay, closingTime, shoulderThrough, standFirm } from './abilities.ts';
import { toll } from './toll.ts';

/** Brannoch, the Tollkeeper. Kit: docs/CHAMPIONS.md, number 1. */
export const brannoch: UnitDef = {
  id: 'brannoch',
  kind: 'champion',
  radius: 0.95,
  height: 2.8,
  base: {
    ...emptyStats(),
    health: 680,
    healthRegen: 1.7,
    mana: 310,
    manaRegen: 1.6,
    attack: 62,
    armor: 36,
    resist: 32,
    attackSpeed: 0.66,
    range: 1.5,
    moveSpeed: 5.35,
  },
  growth: {
    health: 109,
    healthRegen: 0.17,
    mana: 42,
    manaRegen: 0.1,
    attack: 3.4,
    armor: 4.3,
    resist: 1.9,
    attackSpeed: 0.022,
  },
  attack: { windup: 0.27, projectileSpeed: 0, visual: 'brannoch.attack' },
  abilities: { Q: barredWay, W: standFirm, E: shoulderThrough, R: closingTime, D: blink },
  passive: toll,
  respawn: 4,
};
