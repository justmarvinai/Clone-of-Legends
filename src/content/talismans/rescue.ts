import { boost } from '../../sim/abilities/blocks.ts';
import type { AbilityDef } from '../../sim/core/defs.ts';
import { hypot } from '../../sim/core/math.ts';
import type { Unit } from '../../sim/core/unit.ts';
import { giveShield, heal } from '../../sim/systems/damage.ts';
import { cleanse } from '../../sim/systems/status.ts';

/** One heal, shared with the ally nearby who needs it most. Alone the champion keeps a bit more for itself. */
export const sharedBreath: AbilityDef = {
  id: 'talisman.shared_breath',
  targeting: { shape: 'self' },
  maxRank: 1,
  cooldown: [210],
  mana: [0],
  windup: 0,
  values: { range: [11], heal: [80], perLevel: [16], alone: [1.3], speed: [0.25], speedTime: [1.2] },
  onRelease({ world, caster, value }) {
    let friend: Unit | null = null;
    let least = 1;
    for (const unit of world.units) {
      if (unit === caster || !unit.alive || unit.team !== caster.team || unit.def.kind !== 'champion')
        continue;
      if (hypot(unit.x - caster.x, unit.y - caster.y) > value('range')) continue;
      const share = unit.health / unit.stats.health;
      if (share >= least) continue;
      least = share;
      friend = unit;
    }
    const amount = value('heal') + value('perLevel') * caster.level;
    const mod = { percent: { moveSpeed: value('speed') } };
    heal(world, caster, friend ? amount : amount * value('alone'), caster);
    boost(world, caster, 'breath', mod, value('speedTime'));
    if (!friend) return;
    heal(world, friend, amount, caster);
    boost(world, friend, 'breath', mod, value('speedTime'), caster);
  },
};

/** A strong shield. The stone is heavy, so walking is slower until it wears off. */
export const stoneskin: AbilityDef = {
  id: 'talisman.stoneskin',
  targeting: { shape: 'self' },
  maxRank: 1,
  cooldown: [180],
  mana: [0],
  windup: 0,
  values: { amount: [120], perLevel: [22], duration: [2.5], slow: [0.15] },
  onRelease({ world, caster, value }) {
    const amount = value('amount') + value('perLevel') * caster.level;
    giveShield(world, caster, amount, value('duration'), caster);
    boost(world, caster, 'stoneskin', { percent: { moveSpeed: -value('slow') } }, value('duration'));
  },
};

/** Shakes off everything that hinders the champion, even while it cannot move. */
export const unbind: AbilityDef = {
  id: 'talisman.unbind',
  targeting: { shape: 'self' },
  maxRank: 1,
  cooldown: [210],
  mana: [0],
  windup: 0,
  whileControlled: true,
  values: { tenacity: [0.5], duration: [3] },
  onRelease({ world, caster, value }) {
    cleanse(caster);
    boost(world, caster, 'unbind', { flat: { tenacity: value('tenacity') } }, value('duration'));
  },
};
