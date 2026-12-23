/** Finished items for fighters and assassins. */
import { boost, effectDamage } from '../../sim/abilities/blocks.ts';
import { addEffect, type EffectDef, findEffect, removeEffect } from '../../sim/core/effects.ts';
import type { ItemDef } from '../../sim/core/items.ts';
import { applyStatus } from '../../sim/systems/status.ts';
import { WOUND } from './components.ts';

const page: EffectDef = { id: 'debuff.page', badge: 'bad', values: {}, maxStacks: 6 };
const stripped: EffectDef = {
  id: 'debuff.stripped',
  badge: 'bad',
  values: {},
  mod: { total: { armor: -0.25 } },
};
const braced: EffectDef = {
  id: 'buff.second_wind',
  badge: 'good',
  values: { taken: 0.75 },
  beforeDamageTaken(_world, _unit, info, { def: { values } }) {
    info.amount *= values.taken;
  },
};

/** Badges these items hand out. */
export const fighterEffects: readonly EffectDef[] = [page, stripped, braced];

export const fighterItems: readonly ItemDef[] = [
  {
    id: 'quarrels_end',
    group: 'finished',
    tags: ['attack', 'health', 'haste'],
    cost: 3100,
    from: ['heavy_maul_head', 'ox_heart', 'metronome'],
    mod: { flat: { attack: 45, health: 300, haste: 15 } },
    effect: {
      id: 'quarrels_end',
      values: { build: 4, most: 0.1, pause: 2.5 },
      beforeDamageDealt(world, _unit, info, { state, def: { values } }) {
        if (info.target.def.kind !== 'champion') return;
        if (world.time - (state.last ?? -1e9) > values.pause) state.since = world.time;
        state.last = world.time;
        info.amount *= 1 + values.most * Math.min(1, (world.time - state.since) / values.build);
      },
    },
  },
  {
    id: 'twin_verdict',
    group: 'finished',
    tags: ['attack', 'speed', 'health'],
    cost: 3000,
    from: ['heavy_maul_head', 'splitwood_limb', 'ox_heart'],
    mod: { flat: { attack: 40, health: 200 }, percent: { attackSpeed: 0.2 } },
    effect: {
      id: 'twin_verdict',
      values: { ready: 6, first: 0.8, second: 0.85, pause: 1.5 },
      onCast(world, _unit, ability, { state, def: { values } }) {
        if (!'QWER'.includes(ability.slot) || world.time < (state.nextAt ?? 0)) return;
        state.until = world.time + values.ready;
      },
      onAttackHit(world, _unit, _target, { state, def: { values } }) {
        if ((state.until ?? 0) <= world.time) return;
        state.until = 0;
        state.twin = 1;
        state.nextAt = world.time + values.pause;
      },
      beforeDamageDealt(_world, _unit, info, { state, def: { values } }) {
        if (state.twin && info.cause === 'attack') info.amount *= values.first;
      },
      afterDamageDealt(world, unit, { cause, target }, _dealt, { state, def: { values } }) {
        if (!state.twin || cause !== 'attack') return;
        state.twin = 0;
        const amount = unit.stats.attack * values.second;
        if (target.alive)
          effectDamage(world, unit, target, { amount, type: 'physical', visual: 'item.twin' });
      },
    },
  },
  {
    id: 'butchers_almanac',
    group: 'finished',
    tags: ['attack', 'health'],
    cost: 2900,
    from: ['heavy_maul_head', 'ox_heart'],
    mod: { flat: { attack: 40, health: 350 } },
    effect: {
      id: 'butchers_almanac',
      values: { keep: 6, strip: 4 },
      afterDamageDealt(world, unit, { target, cause }, _dealt, { def: { values } }) {
        if (target.def.kind !== 'champion' || cause === 'effect' || !target.alive) return;
        const key = `page${unit.id}`;
        const marks = findEffect(target, key);
        if (marks && marks.stacks >= 6 && cause === 'ability') {
          removeEffect(world, target, key);
          addEffect(world, target, stripped, { duration: values.strip, source: unit });
          return;
        }
        addEffect(world, target, page, { key, duration: values.keep, source: unit });
      },
    },
  },
  {
    id: 'second_wind_harness',
    group: 'finished',
    tags: ['attack', 'haste', 'defence'],
    cost: 3000,
    from: ['heavy_maul_head', 'hide_wrap', 'metronome'],
    family: 'lifeline',
    mod: { flat: { attack: 50, haste: 15, armor: 40 } },
    effect: {
      id: 'second_wind_harness',
      values: { loss: 0.25, within: 2, speed: 0.25, duration: 2, pause: 45 },
      afterDamageTaken(world, unit, _info, dealt, { state, def: { values } }) {
        const share = dealt / unit.stats.health;
        // The sum runs dry evenly, so only a sudden loss fills it.
        const drained = ((world.time - (state.last ?? -1e9)) / values.within) * values.loss;
        state.lost = Math.max(0, (state.lost ?? 0) - drained) + share;
        state.last = world.time;
        if (state.lost < values.loss || world.time - (state.at ?? -1e9) < values.pause || unit.health <= 0)
          return;
        state.at = world.time;
        addEffect(world, unit, braced, { duration: values.duration });
        const mod = { percent: { moveSpeed: values.speed } };
        boost(world, unit, 'second_wind.speed', mod, values.duration);
      },
    },
  },
  {
    id: 'hollow_needle',
    group: 'finished',
    tags: ['attack'],
    cost: 2800,
    from: ['heavy_maul_head', 'piercers_awl'],
    mod: { flat: { attack: 55, pierce: 18 } },
    effect: {
      id: 'hollow_needle',
      values: { memory: 1.2, damage: 60, share: 0.4, slow: 0.35, slowTime: 1.2, pause: 10 },
      onTick(world, unit, { state }) {
        if (unit.brush !== 0 || unit.stealthUntil > world.time) state.hidden = world.time;
      },
      afterDamageDealt(world, unit, { cause, target }, _dealt, { state, def: { values } }) {
        if (cause === 'effect' || target.def.kind !== 'champion' || !target.alive) return;
        if (world.time - (state.hidden ?? -1e9) > values.memory) return;
        if (world.time - (state.at ?? -1e9) < values.pause) return;
        state.at = world.time;
        applyStatus(world, target, 'slow', values.slowTime, unit, values.slow);
        const amount = values.damage + unit.stats.attack * values.share;
        effectDamage(world, unit, target, { amount, type: 'physical', visual: 'item.needle' });
      },
    },
  },
  {
    id: 'cutpurse_gloves',
    group: 'finished',
    tags: ['attack', 'haste'],
    cost: 2700,
    from: ['piercers_awl', 'whetted_shard', 'whetted_shard', 'metronome'],
    mod: { flat: { attack: 50, pierce: 12, haste: 15 } },
    effect: {
      id: 'cutpurse_gloves',
      values: { refund: 0.2 },
      onTakedown(_world, unit, _victim, { def: { values } }) {
        const ultimate = unit.abilities.find(({ slot }) => slot === 'R');
        if (ultimate && ultimate.rank > 0) ultimate.readyAt -= ultimate.duration * values.refund;
      },
    },
  },
  {
    id: 'quiet_knife',
    group: 'finished',
    tags: ['attack'],
    cost: 2900,
    from: ['heavy_maul_head', 'piercers_awl'],
    mod: { flat: { attack: 50, pierce: 15 } },
    effect: {
      id: 'quiet_knife',
      values: { stealth: 1.5 },
      onTakedown(world, unit, _victim, { def: { values } }) {
        if (unit.alive) unit.stealthUntil = world.time + values.stealth;
      },
    },
  },
  {
    id: 'gravediggers_spade',
    group: 'finished',
    tags: ['attack', 'health'],
    cost: 2700,
    from: ['rusted_pin', 'ox_heart', 'whetted_shard'],
    mod: { flat: { attack: 40, health: 300 } },
    effect: {
      id: 'gravediggers_spade',
      values: { ...WOUND, deep: 0.6, below: 0.5 },
      afterDamageDealt(world, unit, { cause, target, type }, _dealt, { def: { values } }) {
        if (target.def.kind !== 'champion' || cause === 'effect' || type !== 'physical') return;
        const low = target.health < target.stats.health * values.below;
        applyStatus(world, target, 'wound', values.seconds, unit, low ? values.deep : values.strength);
      },
    },
  },
];
