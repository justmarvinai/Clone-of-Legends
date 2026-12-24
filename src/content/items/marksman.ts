/** Finished items for marksmen. */
import { boost, effectDamage } from '../../sim/abilities/blocks.ts';
import { addEffect, type EffectDef, findEffect, removeEffect } from '../../sim/core/effects.ts';
import type { ItemDef } from '../../sim/core/items.ts';
import { angleDelta } from '../../sim/core/math.ts';
import { giveShield } from '../../sim/systems/damage.ts';
import { launchLine } from '../../sim/systems/projectiles.ts';
import { applyStatus } from '../../sim/systems/status.ts';
import { reveal } from '../../sim/systems/vision.ts';
import { WOUND } from './components.ts';

/** Marks on an enemy that only their owner reads. */
const crack: EffectDef = { id: 'debuff.crack', badge: 'bad', values: {}, maxStacks: 5 };
const tally: EffectDef = { id: 'debuff.tally', badge: 'bad', values: {}, maxStacks: 5 };

/** Badges these items hand out. */
export const marksmanEffects: readonly EffectDef[] = [crack, tally];

export const marksmanItems: readonly ItemDef[] = [
  {
    id: 'sunsplitter',
    group: 'finished',
    tags: ['attack', 'crit'],
    cost: 3300,
    from: ['heavy_maul_head', 'keen_eyeglass', 'whetted_shard'],
    mod: { flat: { attack: 60, crit: 0.25 } },
    effect: {
      id: 'sunsplitter',
      values: { perCrack: 0.08, duration: 5 },
      beforeDamageDealt(_world, unit, info, { def: { values } }) {
        const cracks = info.crit ? findEffect(info.target, `crack${unit.id}`) : undefined;
        if (cracks) info.amount *= 1 + values.perCrack * cracks.stacks;
      },
      afterDamageDealt(world, unit, { crit, target }, _dealt, { def: { values } }) {
        if (!crit || !target.alive || target.def.kind === 'structure') return;
        addEffect(world, target, crack, { key: `crack${unit.id}`, duration: values.duration, source: unit });
      },
    },
  },
  {
    id: 'weathervane',
    group: 'finished',
    tags: ['speed', 'crit'],
    cost: 2700,
    from: ['splitwood_limb', 'splitwood_limb', 'keen_eyeglass', 'quick_buckle'],
    mod: { flat: { crit: 0.25 }, percent: { attackSpeed: 0.45, moveSpeed: 0.04 } },
    effect: {
      id: 'weathervane',
      values: { turn: 0.7, perTurn: 0.04, most: 3, duration: 2.5, fight: 3 },
      onTick(world, unit, { state, def: { values } }) {
        if (!unit.moving || world.time - unit.lastFoughtAt > values.fight) return;
        const turned = Math.abs(angleDelta(state.heading ?? unit.facing, unit.facing));
        if (turned < values.turn) return;
        state.heading = unit.facing;
        const running = findEffect(unit, 'weathervane.wind');
        state.turns = Math.min(values.most, (running ? (state.turns ?? 0) : 0) + 1);
        const mod = { percent: { moveSpeed: values.perTurn * state.turns } };
        boost(world, unit, 'weathervane.wind', mod, values.duration);
      },
    },
  },
  {
    id: 'splinterstring',
    group: 'finished',
    tags: ['attack', 'speed', 'crit'],
    cost: 2750,
    from: ['splitwood_limb', 'keen_eyeglass', 'whetted_shard', 'whetted_shard'],
    mod: { flat: { attack: 30, crit: 0.2 }, percent: { attackSpeed: 0.35 } },
    effect: {
      id: 'splinterstring',
      values: { every: 3, share: 0.65, range: 6, radius: 0.55, speed: 26 },
      onAttackHit(world, unit, target, { state, def: { values } }) {
        state.count = (state.count ?? 0) + 1;
        if (state.count < values.every) return;
        state.count = 0;
        const dx = target.x - unit.x;
        const dy = target.y - unit.y;
        const length = Math.hypot(dx, dy) || 1;
        const amount = unit.stats.attack * values.share;
        const shot = launchLine(world, unit, {
          dirX: dx / length,
          dirY: dy / length,
          speed: values.speed,
          range: values.range,
          radius: values.radius,
          visual: 'item.splinter',
          onPierce: (w, { visual, dirX, dirY }, other) => {
            effectDamage(w, unit, other, { amount, type: 'physical', visual, dirX, dirY });
            return true;
          },
        });
        shot.x = target.x;
        shot.y = target.y;
        shot.hits.push(target.id);
      },
    },
  },
  {
    id: 'tallymark_bow',
    group: 'finished',
    tags: ['attack', 'speed'],
    cost: 3000,
    from: ['splitwood_limb', 'splitwood_limb', 'whetted_shard', 'whetted_shard'],
    mod: { flat: { attack: 25 }, percent: { attackSpeed: 0.45 } },
    effect: {
      id: 'tallymark_bow',
      values: { share: 0.2, duration: 5 },
      afterDamageDealt(world, unit, { target, cause }, dealt, { def: { values } }) {
        const key = `tally${unit.id}`;
        if (cause !== 'attack' || !target.alive || target.def.kind === 'structure') return;
        const count = addEffect(world, target, tally, { key, duration: values.duration, source: unit });
        count.state.sum = (count.state.sum ?? 0) + dealt;
        if (count.stacks < 5) return;
        const amount = count.state.sum * values.share;
        removeEffect(world, target, key);
        effectDamage(world, unit, target, { amount, type: 'physical', visual: 'item.tally' });
      },
    },
  },
  {
    id: 'red_thread',
    group: 'finished',
    tags: ['attack'],
    cost: 3200,
    from: ['heavy_maul_head', 'barbed_tooth'],
    mod: { flat: { attack: 50, lifesteal: 0.15 } },
    effect: {
      id: 'red_thread',
      values: { most: 60, perLevel: 14, below: 0.35, shield: 4 },
      onHealed(_world, unit, _amount, over, { state, def: { values } }) {
        state.wound = Math.min(values.most + values.perLevel * unit.level, (state.wound ?? 0) + over);
      },
      afterDamageTaken(world, unit, _info, _dealt, { state, def: { values } }) {
        if (!state.wound || unit.health <= 0 || unit.health > unit.stats.health * values.below) return;
        const amount = state.wound;
        state.wound = 0;
        giveShield(world, unit, amount, values.shield, unit);
      },
    },
  },
  {
    id: 'wallbreaker_bolt',
    group: 'finished',
    tags: ['attack', 'crit'],
    cost: 3000,
    from: ['heavy_maul_head', 'piercers_awl', 'keen_eyeglass'],
    family: 'pierce',
    mod: { flat: { attack: 40, crit: 0.2, piercePercent: 0.35 } },
  },
  {
    id: 'last_lamp',
    group: 'finished',
    tags: ['attack', 'defence'],
    cost: 2900,
    from: ['heavy_maul_head', 'woven_charm', 'whetted_shard'],
    family: 'lifeline',
    mod: { flat: { attack: 45, resist: 35 } },
    effect: {
      id: 'last_lamp',
      values: { below: 0.3, lifesteal: 0.25, duration: 3, reveal: 9, pause: 60 },
      afterDamageTaken(world, unit, _info, _dealt, { state, def: { values } }) {
        if (unit.health <= 0 || unit.health > unit.stats.health * values.below) return;
        if (world.time - (state.at ?? -1e9) < values.pause) return;
        state.at = world.time;
        boost(world, unit, 'last_lamp.light', { flat: { lifesteal: values.lifesteal } }, values.duration);
        if (unit.team === 2) return;
        for (const other of world.units) {
          if (other.team === unit.team || other.stealthUntil <= world.time) continue;
          if (Math.hypot(other.x - unit.x, other.y - unit.y) > values.reveal) continue;
          reveal(world, other, unit.team, values.duration);
        }
      },
    },
  },
  {
    id: 'rust_nail_arrow',
    group: 'finished',
    tags: ['attack', 'speed', 'crit'],
    cost: 2600,
    from: ['rusted_pin', 'splitwood_limb', 'keen_eyeglass'],
    mod: { flat: { attack: 30, crit: 0.2 }, percent: { attackSpeed: 0.2 } },
    effect: {
      id: 'rust_nail_arrow',
      values: { ...WOUND },
      onAttackHit(world, unit, target, { def: { values } }) {
        if (target.def.kind !== 'champion') return;
        applyStatus(world, target, 'wound', values.seconds, unit, values.strength);
      },
    },
  },
];
