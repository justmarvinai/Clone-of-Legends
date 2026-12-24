import { emptyStats, type UnitDef } from '../../../sim/core/defs.ts';
import { blink } from '../../talismans/blink.ts';
import { finalDraft, fullStop, strikethrough, stroke } from './abilities.ts';
import { annotated } from './annotated.ts';

/** Vespera Quill, the Living Manuscript. Kit: docs/CHAMPIONS.md, number 9. */
export const vespera: UnitDef = {
  id: 'vespera',
  kind: 'champion',
  radius: 0.75,
  height: 2.7,
  base: {
    ...emptyStats(),
    health: 600,
    healthRegen: 1,
    mana: 420,
    manaRegen: 2.4,
    attack: 53,
    armor: 22,
    resist: 30,
    attackSpeed: 0.66,
    range: 6,
    moveSpeed: 5.45,
  },
  growth: {
    health: 97,
    healthRegen: 0.1,
    mana: 48,
    manaRegen: 0.16,
    attack: 2.8,
    armor: 4,
    resist: 1.2,
    attackSpeed: 0.018,
  },
  attack: { windup: 0.22, projectileSpeed: 24, visual: 'vespera.attack' },
  abilities: { Q: stroke, W: fullStop, E: strikethrough, R: finalDraft, D: blink },
  passive: annotated,
  respawn: 4,
};
