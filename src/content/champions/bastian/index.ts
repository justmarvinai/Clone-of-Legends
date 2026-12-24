import { emptyStats, type UnitDef } from '../../../sim/core/defs.ts';
import { blink } from '../../talismans/blink.ts';
import { crook, gatherRound, sendThem, stampede } from './abilities.ts';
import { flock } from './flock.ts';

/** Bastian Crook, Shepherd of Stones. Kit: docs/CHAMPIONS.md, number 18. */
export const bastian: UnitDef = {
  id: 'bastian',
  kind: 'champion',
  radius: 0.85,
  height: 2.8,
  base: {
    ...emptyStats(),
    health: 660,
    healthRegen: 1.6,
    mana: 330,
    manaRegen: 2,
    attack: 58,
    armor: 34,
    resist: 32,
    attackSpeed: 0.65,
    range: 1.7,
    moveSpeed: 5.4,
  },
  growth: {
    health: 106,
    healthRegen: 0.16,
    mana: 42,
    manaRegen: 0.13,
    attack: 3,
    armor: 4.5,
    resist: 1.9,
    attackSpeed: 0.02,
  },
  attack: { windup: 0.26, projectileSpeed: 0, visual: 'bastian.attack' },
  abilities: { Q: sendThem, W: gatherRound, E: crook, R: stampede, D: blink },
  passive: flock,
  respawn: 4,
};
