import { emptyStats, type UnitDef } from '../../../sim/core/defs.ts';
import { blink } from '../../talismans/blink.ts';
import { escrow, foreclosure, interest, itemize } from './abilities.ts';
import { ledger } from './ledger.ts';

/** Ysolde Karr, the Unpaid. Kit: docs/CHAMPIONS.md, number 2. */
export const ysolde: UnitDef = {
  id: 'ysolde',
  kind: 'champion',
  radius: 0.75,
  height: 2.6,
  base: {
    ...emptyStats(),
    health: 670,
    healthRegen: 1.5,
    mana: 300,
    manaRegen: 1.6,
    attack: 65,
    armor: 33,
    resist: 32,
    attackSpeed: 0.7,
    range: 1.7,
    moveSpeed: 5.55,
  },
  growth: {
    health: 110,
    healthRegen: 0.14,
    mana: 40,
    manaRegen: 0.1,
    attack: 3.8,
    armor: 4.4,
    resist: 1.8,
    attackSpeed: 0.03,
  },
  attack: { windup: 0.22, projectileSpeed: 0, visual: 'ysolde.attack' },
  abilities: { Q: itemize, W: escrow, E: interest, R: foreclosure, D: blink },
  passive: ledger,
  respawn: 4,
};
