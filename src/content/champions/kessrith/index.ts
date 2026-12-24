import { emptyStats, type UnitDef } from '../../../sim/core/defs.ts';
import { blink } from '../../talismans/blink.ts';
import { lightsOut, lunge, snuff, worry } from './abilities.ts';
import { guttering } from './guttering.ts';

/** Kessrith, the Lantern Hound. Kit: docs/CHAMPIONS.md, number 5. */
export const kessrith: UnitDef = {
  id: 'kessrith',
  kind: 'champion',
  radius: 0.85,
  height: 2.3,
  base: {
    ...emptyStats(),
    health: 650,
    healthRegen: 1.6,
    mana: 290,
    manaRegen: 1.7,
    attack: 62,
    armor: 32,
    resist: 32,
    attackSpeed: 0.7,
    range: 1.4,
    moveSpeed: 5.65,
  },
  growth: {
    health: 104,
    healthRegen: 0.14,
    mana: 38,
    manaRegen: 0.1,
    attack: 3.4,
    armor: 4.2,
    resist: 1.7,
    attackSpeed: 0.03,
  },
  attack: { windup: 0.2, projectileSpeed: 0, visual: 'kessrith.attack' },
  abilities: { Q: lunge, W: snuff, E: worry, R: lightsOut, D: blink },
  passive: guttering,
  respawn: 4,
};
