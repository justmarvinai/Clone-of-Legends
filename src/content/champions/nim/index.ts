import { emptyStats, type UnitDef } from '../../../sim/core/defs.ts';
import { blink } from '../../talismans/blink.ts';
import { callIt, doubleOrNothing, sleight, toss } from './abilities.ts';
import { bothSides } from './coin.ts';
import { pretend } from './decoy.ts';

/** Nim Farthing, the Even Odds. Kit: docs/CHAMPIONS.md, number 11. */
export const nim: UnitDef = {
  id: 'nim',
  kind: 'champion',
  radius: 0.7,
  height: 2.5,
  base: {
    ...emptyStats(),
    health: 585,
    healthRegen: 1,
    mana: 410,
    manaRegen: 2.4,
    attack: 53,
    armor: 23,
    resist: 30,
    attackSpeed: 0.67,
    range: 6,
    moveSpeed: 5.5,
  },
  growth: {
    health: 93,
    healthRegen: 0.1,
    mana: 46,
    manaRegen: 0.16,
    attack: 2.8,
    armor: 4,
    resist: 1.2,
    attackSpeed: 0.02,
  },
  attack: { windup: 0.21, projectileSpeed: 25, visual: 'nim.attack' },
  abilities: { Q: toss, W: callIt, E: sleight, R: doubleOrNothing, D: blink },
  passive: bothSides,
  respawn: 4,
};

/** Somebody who looks like Nim and is not. */
export const decoy: UnitDef = {
  id: 'nim.decoy',
  look: 'nim',
  kind: 'champion',
  radius: nim.radius,
  height: nim.height,
  base: { ...emptyStats(), health: 1, range: nim.base.range, attackSpeed: 0.67, attack: 1 },
  growth: {},
  attack: nim.attack,
  abilities: {},
  passive: pretend,
  sight: 0,
  decoy: true,
};
