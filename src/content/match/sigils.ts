/** Sigils of the Colossus. One stack is the plain form, the second one evolves it. */
import { boost, effectDamage } from '../../sim/abilities/blocks.ts';
import type { EffectDef } from '../../sim/core/effects.ts';
import { giveShield, heal } from '../../sim/systems/damage.ts';

const flint: EffectDef = {
  id: 'sigil.flint',
  badge: 'good',
  values: { execute: 0.08, below: 0.4 },
  mod: { total: { attack: 0.06, power: 0.06 }, flat: { attack: 4, power: 6 } },
  // Evolved: the wounded burn brighter.
  beforeDamageDealt(_world, _unit, info, { stacks, def: { values } }) {
    if (stacks < 2 || info.target.def.kind !== 'champion') return;
    if (info.target.health < info.target.stats.health * values.below) info.amount *= 1 + values.execute;
  },
};

const bark: EffectDef = {
  id: 'sigil.bark',
  badge: 'good',
  values: { calm: 10, shield: 0.08 },
  mod: { total: { armor: 0.07, resist: 0.07 }, flat: { armor: 5, resist: 5 } },
  // Evolved: whoever stays out of trouble grows a shield.
  onTick(world, unit, { stacks, state, def: { values } }) {
    if (stacks < 2 || world.tick % 60 !== 0 || world.time - unit.lastFoughtAt < values.calm) return;
    if ((state.until ?? 0) > world.time && unit.shields.length > 0) return;
    state.until = world.time + 60;
    giveShield(world, unit, unit.stats.health * values.shield, 60, unit);
  },
};

const gale: EffectDef = {
  id: 'sigil.gale',
  badge: 'good',
  values: { speed: 0.35, seconds: 3 },
  mod: { percent: { moveSpeed: 0.035 }, flat: { slowResist: 0.1 } },
  // Evolved: takedowns lift the pace.
  onTakedown(world, unit, _victim, { stacks, def: { values } }) {
    if (stacks < 2) return;
    boost(world, unit, 'gale.rush', { percent: { moveSpeed: values.speed } }, values.seconds);
  },
};

const brook: EffectDef = {
  id: 'sigil.brook',
  badge: 'good',
  values: { share: 0.008, evolved: 0.06, every: 5 },
  // Missing health comes back every few seconds. Evolved: damage to champions brings some back as well.
  onTick(world, unit, { stacks, def: { values } }) {
    if (world.tick % (values.every * 60) !== 0) return;
    heal(world, unit, (unit.stats.health - unit.health) * values.share * values.every * stacks, unit);
    unit.mana = Math.min(unit.stats.mana, unit.mana + unit.stats.mana * values.share * values.every * stacks);
  },
  afterDamageDealt(world, unit, info, dealt, { stacks, def: { values } }) {
    if (stacks >= 2 && info.target.def.kind === 'champion') heal(world, unit, dealt * values.evolved, unit);
  },
};

const bell: EffectDef = {
  id: 'sigil.bell',
  badge: 'good',
  values: { refund: 1 },
  mod: { flat: { haste: 8 } },
  // Evolved: every Talisman and ultimate rings the basic abilities ready.
  onCast(world, unit, ability, { stacks, def: { values } }) {
    if (stacks < 2 || !(ability.slot === 'R' || ability.slot === 'D' || ability.slot === 'F')) return;
    for (const other of unit.abilities) {
      if (!'QWE'.includes(other.slot)) continue;
      other.readyAt = Math.max(world.time, other.readyAt - values.refund * 2);
    }
  },
};

const lens: EffectDef = {
  id: 'sigil.lens',
  badge: 'good',
  values: { structures: 0.1, burn: 0.02, every: 10 },
  mod: { flat: { sight: 1.5 } },
  beforeDamageDealt(_world, _unit, info, { stacks, def: { values } }) {
    if (info.target.def.kind === 'structure') info.amount *= 1 + values.structures * stacks;
  },
  // Evolved: the first hit on a champion burns through a part of its health.
  afterDamageDealt(world, unit, info, _dealt, { stacks, state, def: { values } }) {
    const { target } = info;
    if (stacks < 2 || info.cause === 'effect' || target.def.kind !== 'champion' || !target.alive) return;
    if (world.time - (state.at ?? -1e9) < values.every) return;
    state.at = world.time;
    const amount = target.stats.health * values.burn;
    effectDamage(world, unit, target, { amount, type: 'true', visual: 'effect.lens' });
  },
};

export const sigils: readonly EffectDef[] = [flint, bark, gale, brook, bell, lens];
