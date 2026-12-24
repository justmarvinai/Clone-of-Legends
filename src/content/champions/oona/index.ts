import { emptyStats, type UnitDef } from '../../../sim/core/defs.ts';
import { blink } from '../../talismans/blink.ts';
import { cupTheFlame, festivalNight, flicker, lightTheWay } from './abilities.ts';
import { warmGlow } from './lamps.ts';

/** Oona Candlewick, the Lamplighter. Kit: docs/CHAMPIONS.md, number 17. */
export const oona: UnitDef = {
  id: 'oona',
  kind: 'champion',
  radius: 0.7,
  height: 2.2,
  base: {
    ...emptyStats(),
    health: 580,
    healthRegen: 1.1,
    mana: 400,
    manaRegen: 2.6,
    attack: 50,
    armor: 25,
    resist: 30,
    attackSpeed: 0.66,
    range: 6.1,
    moveSpeed: 5.45,
  },
  growth: {
    health: 92,
    healthRegen: 0.11,
    mana: 50,
    manaRegen: 0.18,
    attack: 2.6,
    armor: 4.2,
    resist: 1.2,
    attackSpeed: 0.018,
  },
  attack: { windup: 0.2, projectileSpeed: 22, visual: 'oona.attack' },
  abilities: { Q: flicker, W: lightTheWay, E: cupTheFlame, R: festivalNight, D: blink },
  passive: warmGlow,
  respawn: 4,
};

/** Stands until somebody knocks it over. */
export const lamp: UnitDef = {
  id: 'oona.lamp',
  kind: 'ward',
  radius: 0.4,
  height: 2.3,
  base: { ...emptyStats(), health: 3 },
  growth: {},
  attack: null,
  abilities: {},
  anchored: true,
  brittle: true,
  sight: 0,
  worth: { gold: 8, xp: 0 },
};
