import { effectDamage } from '../../sim/abilities/blocks.ts';
import type { AbilityDef } from '../../sim/core/defs.ts';
import { heal } from '../../sim/systems/damage.ts';

/** Burns a mark into a monster or minion: a large bite of true damage that decides who gets the last hit. */
export const brand: AbilityDef = {
  id: 'talisman.brand',
  targeting: { shape: 'unit', range: 'range', side: 'prey' },
  maxRank: 1,
  cooldown: [55],
  mana: [0],
  windup: 0,
  values: { range: [5.5], damage: [450], perLevel: [40], heal: [60], healShare: [0.08] },
  onRelease({ world, caster, target, value }) {
    if (!target?.alive) return;
    const amount = value('damage') + value('perLevel') * (caster.level - 1);
    effectDamage(world, caster, target, { amount, type: 'true', visual: 'talisman.brand' });
    heal(world, caster, value('heal') + caster.stats.health * value('healShare'), caster);
  },
};
