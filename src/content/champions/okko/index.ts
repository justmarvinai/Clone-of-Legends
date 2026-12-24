import { emptyStats, type UnitDef } from '../../../sim/core/defs.ts';
import { blink } from '../../talismans/blink.ts';
import { bulkhead, hotRivets, launchDay, vent } from './abilities.ts';
import { fullSteam } from './steam.ts';

/** Okko Brandt, the Riveter. Kit: docs/CHAMPIONS.md, number 15. */
export const okko: UnitDef = {
  id: 'okko',
  kind: 'champion',
  radius: 0.85,
  height: 2.7,
  base: {
    ...emptyStats(),
    health: 655,
    healthRegen: 1.1,
    mana: 290,
    manaRegen: 1.7,
    attack: 61,
    armor: 27,
    resist: 30,
    attackSpeed: 0.68,
    range: 6.3,
    moveSpeed: 5.4,
  },
  growth: {
    health: 104,
    healthRegen: 0.11,
    mana: 36,
    manaRegen: 0.11,
    attack: 3.4,
    armor: 4.3,
    resist: 1.3,
    attackSpeed: 0.032,
  },
  attack: { windup: 0.18, projectileSpeed: 34, visual: 'okko.attack' },
  abilities: { Q: hotRivets, W: bulkhead, E: vent, R: launchDay, D: blink },
  passive: fullSteam,
  respawn: 4,
};
