import type { UnitDef } from '../../../sim/core/defs.ts';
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
    health: 690,
    healthRegen: 1.7,
    mana: 310,
    manaRegen: 1.6,
    attack: 62,
    power: 0,
    armor: 36,
    resist: 32,
    attackSpeed: 0.66,
    crit: 0,
    haste: 0,
    pierce: 0,
    piercePercent: 0,
    lifesteal: 0,
    range: 1.5,
    moveSpeed: 5.35,
    tenacity: 0,
  },
  growth: {
    health: 112,
    healthRegen: 0.17,
    mana: 42,
    manaRegen: 0.1,
    attack: 3.4,
    armor: 4.6,
    resist: 1.9,
    attackSpeed: 0.022,
  },
  attack: { windup: 0.27, projectileSpeed: 0, visual: 'brannoch.attack' },
  abilities: { Q: barredWay, W: standFirm, E: shoulderThrough, R: closingTime, D: blink },
  passive: toll,
  respawn: 4,
};
