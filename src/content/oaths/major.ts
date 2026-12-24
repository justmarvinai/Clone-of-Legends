/** Major Oaths: one per match, each for a way to play. */

import { boost, burst, effectDamage, enemiesInCircle } from '../../sim/abilities/blocks.ts';
import { addEffect, type EffectDef, removeEffect } from '../../sim/core/effects.ts';
import type { OathDef } from '../../sim/core/items.ts';
import { hypot } from '../../sim/core/math.ts';
import { reveal } from '../../sim/systems/vision.ts';

/** Damage of an Oath: fixed, per level, and from whichever of the two damage stats is higher. */
interface Force {
  damage: number;
  perLevel: number;
  attack: number;
  power: number;
}

function force(values: Record<string, number>, level: number, attack: number, power: number): number {
  const { damage, perLevel, attack: byAttack, power: byPower } = values as unknown as Force;
  return damage + perLevel * (level - 1) + Math.max(attack * byAttack, power * byPower);
}

const watched: EffectDef = {
  id: 'debuff.watched',
  badge: 'bad',
  values: { damage: 20, perLevel: 5, attack: 0.1, power: 0.12 },
  afterDamageTaken(world, unit, { source, cause }, _dealt, effect) {
    const watcher = world.unit(effect.source);
    if (!watcher || source === watcher || source.def.kind !== 'champion' || cause === 'effect') return;
    removeEffect(world, unit, effect.key);
    if (!unit.alive) return;
    const amount = force(effect.def.values, watcher.level, watcher.stats.attack, watcher.stats.power);
    effectDamage(world, watcher, unit, { amount, type: 'magic', visual: 'oath.eye' });
  },
};

export const majorOaths: readonly OathDef[] = [
  {
    id: 'long_blade',
    rank: 'major',
    effect: {
      id: 'long_blade',
      values: { hits: 3, memory: 3, speed: 0.35, perLevel: 0.02, duration: 3 },
      onAttackHit(world, unit, target, { state, def: { values } }) {
        if (target.def.kind !== 'champion') return;
        const again = state.target === target.id && world.time - state.at < values.memory;
        state.hits = again ? state.hits + 1 : 1;
        state.target = target.id;
        state.at = world.time;
        if (state.hits < values.hits) return;
        const speed = values.speed + values.perLevel * (unit.level - 1);
        boost(world, unit, 'long_blade.rush', { percent: { attackSpeed: speed } }, values.duration);
      },
    },
  },
  {
    id: 'struck_match',
    rank: 'major',
    effect: {
      id: 'struck_match',
      values: { within: 4, pause: 18, damage: 40, perLevel: 11, attack: 0.3, power: 0.35, radius: 2.2 },
      // The slot of the last cast tells the abilities apart.
      onCast(_world, _unit, { slot }, { state }) {
        const index = 'QWER'.indexOf(slot);
        if (index >= 0) state.slot = index + 1;
      },
      afterDamageDealt(world, unit, { cause, target }, _dealt, { state, def: { values } }) {
        if (cause !== 'ability' || target.def.kind !== 'champion' || !target.alive) return;
        if (world.time - (state.at ?? -1e9) < values.pause) return;
        const key = `spark${target.id}`;
        const sameSpark =
          state[key] === state.slot || world.time - (state[`${key}at`] ?? -1e9) > values.within;
        state[`${key}at`] = world.time;
        if (sameSpark) {
          state[key] = state.slot;
          return;
        }
        state[key] = 0;
        state.at = world.time;
        const amount = force(values, unit.level, unit.stats.attack, unit.stats.power);
        burst(world, unit, 'oath.match', values.radius, target);
        for (const other of enemiesInCircle(world, unit, target.x, target.y, values.radius)) {
          effectDamage(world, unit, other, { amount, type: 'magic', visual: 'oath.match', area: true });
        }
      },
    },
  },
  {
    id: 'last_wall',
    rank: 'major',
    effect: {
      id: 'last_wall',
      values: {
        pause: 20,
        duration: 2.5,
        armor: 25,
        perLevel: 3,
        radius: 3.6,
        damage: 30,
        perLevelDamage: 8,
        share: 0.03,
      },
      onControl(world, unit, target, control, { state, def: { values } }) {
        if (target.def.kind !== 'champion' || control.kind === 'slow') return;
        if (world.time - (state.at ?? -1e9) < values.pause) return;
        state.at = world.time;
        const hard = values.armor + values.perLevel * (unit.level - 1);
        boost(world, unit, 'last_wall.stone', { flat: { armor: hard, resist: hard } }, values.duration);
        world.later(values.duration, () => {
          if (!unit.alive) return;
          const amount =
            values.damage + values.perLevelDamage * (unit.level - 1) + unit.stats.health * values.share;
          burst(world, unit, 'oath.wall', values.radius);
          for (const other of enemiesInCircle(world, unit, unit.x, unit.y, values.radius)) {
            effectDamage(world, unit, other, { amount, type: 'magic', visual: 'oath.wall', area: true });
          }
        });
      },
    },
  },
  {
    id: 'open_hand',
    rank: 'major',
    effect: {
      id: 'open_hand',
      values: { pause: 9, speed: 0.25, duration: 2 },
      onHelp(world, unit, target, _amount, { state, def: { values } }) {
        if (target === unit || target.def.kind !== 'champion') return;
        if (world.time - (state.at ?? -1e9) < values.pause) return;
        state.at = world.time;
        const mod = { percent: { moveSpeed: values.speed } };
        boost(world, unit, 'open_hand.speed', mod, values.duration);
        boost(world, target, 'open_hand.speed', mod, values.duration, unit);
      },
    },
  },
  {
    id: 'red_harvest',
    rank: 'major',
    effect: {
      id: 'red_harvest',
      values: { cut: 0.4, speed: 0.3, duration: 2.5 },
      onTakedown(world, unit, _victim, { def: { values } }) {
        for (const ability of unit.abilities) {
          const left = ability.readyAt - world.time;
          if ('QWE'.includes(ability.slot) && left > 0) ability.readyAt -= left * values.cut;
        }
        boost(world, unit, 'red_harvest.speed', { percent: { moveSpeed: values.speed } }, values.duration);
      },
    },
  },
  {
    id: 'patient_eye',
    rank: 'major',
    effect: {
      id: 'patient_eye',
      values: { far: 5.5, duration: 4, pause: 6 },
      afterDamageDealt(world, unit, { cause, target }, _dealt, { state, def: { values } }) {
        if (cause === 'effect' || target.def.kind !== 'champion' || !target.alive || unit.team === 2) return;
        if (hypot(target.x - unit.x, target.y - unit.y) < values.far) return;
        if (world.time - (state.at ?? -1e9) < values.pause) return;
        state.at = world.time;
        reveal(world, target, unit.team, 1);
        addEffect(world, target, watched, {
          duration: values.duration,
          source: unit,
          key: `watched${unit.id}`,
        });
      },
    },
  },
];
