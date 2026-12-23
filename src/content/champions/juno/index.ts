import type { UnitDef } from '../../../sim/core/defs.ts';
import { blink } from '../../talismans/blink.ts';
import { canonize, censer, recoil, ricochet } from './abilities.ts';
import { vigil } from './vigil.ts';

/** Juno Marrable, the Powder Saint. Kit: docs/CHAMPIONS.md, number 13. */
export const juno: UnitDef = {
  id: 'juno',
  kind: 'champion',
  radius: 0.75,
  height: 2.7,
  base: {
    health: 610,
    healthRegen: 0.9,
    mana: 320,
    manaRegen: 1.8,
    attack: 60,
    power: 0,
    armor: 24,
    resist: 30,
    attackSpeed: 0.7,
    crit: 0,
    haste: 0,
    pierce: 0,
    piercePercent: 0,
    lifesteal: 0,
    range: 7.6,
    moveSpeed: 5.5,
    tenacity: 0,
  },
  growth: {
    health: 96,
    healthRegen: 0.1,
    mana: 38,
    manaRegen: 0.12,
    attack: 3.3,
    armor: 4,
    resist: 1.2,
    attackSpeed: 0.03,
  },
  attack: { windup: 0.2, projectileSpeed: 38, visual: 'juno.attack' },
  abilities: { Q: ricochet, W: censer, E: recoil, R: canonize, D: blink },
  passive: vigil,
  respawn: 4,
};
