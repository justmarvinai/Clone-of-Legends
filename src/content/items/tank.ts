/** Finished items for tanks. */

import { burst, effectDamage, enemiesInCircle } from '../../sim/abilities/blocks.ts';
import type { ItemDef } from '../../sim/core/items.ts';
import { hypot } from '../../sim/core/math.ts';
import { setMod, type Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';
import { heal } from '../../sim/systems/damage.ts';
import { applyStatus } from '../../sim/systems/status.ts';
import { WOUND } from './components.ts';

function championsNear(world: World, unit: Unit, range: number, side: 'enemy' | 'ally'): Unit[] {
  return world.units.filter(
    (other) =>
      other !== unit &&
      other.alive &&
      other.def.kind === 'champion' &&
      (other.team === unit.team) === (side === 'ally') &&
      hypot(other.x - unit.x, other.y - unit.y) <= range,
  );
}

export const tankItems: readonly ItemDef[] = [
  {
    id: 'bramblecoat',
    group: 'finished',
    tags: ['defence', 'health'],
    cost: 2700,
    from: ['plated_vest', 'ox_heart'],
    mod: { flat: { armor: 70, health: 300 } },
    effect: {
      id: 'bramblecoat',
      values: { every: 5, radius: 3.4, damage: 40, share: 0.02, slow: 0.25, slowTime: 1 },
      afterDamageTaken(world, unit, { cause }, _dealt, { state, def: { values } }) {
        if (cause === 'effect') return;
        state.hits = (state.hits ?? 0) + 1;
        if (state.hits < values.every || !unit.alive) return;
        state.hits = 0;
        const amount = values.damage + unit.stats.health * values.share;
        burst(world, unit, 'item.thorns', values.radius);
        for (const other of enemiesInCircle(world, unit, unit.x, unit.y, values.radius)) {
          applyStatus(world, other, 'slow', values.slowTime, unit, values.slow);
          effectDamage(world, unit, other, { amount, type: 'magic', visual: 'item.thorns', area: true });
        }
      },
    },
  },
  {
    id: 'kilnwork_plate',
    group: 'finished',
    tags: ['health', 'haste'],
    cost: 3000,
    from: ['giants_rib', 'metronome', 'ox_heart'],
    mod: { flat: { health: 600, haste: 10 } },
    effect: {
      id: 'kilnwork_plate',
      values: { stored: 0.15, most: 60, perLevel: 14, pause: 3 },
      afterDamageTaken(_world, unit, _info, dealt, { state, def: { values } }) {
        const limit = values.most + values.perLevel * unit.level;
        state.heat = Math.min(limit, (state.heat ?? 0) + dealt * values.stored);
      },
      onControl(world, unit, target, _control, { state, def: { values } }) {
        if (!state.heat || state.heat < 20 || world.time - (state.at ?? -1e9) < values.pause) return;
        const amount = state.heat;
        state.heat = 0;
        state.at = world.time;
        effectDamage(world, unit, target, { amount, type: 'magic', visual: 'item.kiln' });
      },
    },
  },
  {
    id: 'quietus_mantle',
    group: 'finished',
    tags: ['defence', 'health', 'haste'],
    cost: 2900,
    from: ['veil_cloth', 'ox_heart', 'metronome'],
    mod: { flat: { resist: 60, health: 350, haste: 10 } },
    effect: {
      id: 'quietus_mantle',
      values: { shorter: 0.5, slow: 0.3, slowTime: 2, pause: 30 },
      onControlled(world, unit, source, control, { state, def: { values } }) {
        if (source === unit || source.def.kind !== 'champion') return;
        if (world.time - (state.at ?? -1e9) < values.pause) return;
        state.at = world.time;
        control.duration *= values.shorter;
        applyStatus(world, source, 'slow', values.slowTime, unit, values.slow);
      },
    },
  },
  {
    id: 'iron_choir',
    group: 'finished',
    tags: ['defence'],
    cost: 2900,
    from: ['plated_vest', 'veil_cloth'],
    mod: { flat: { armor: 50, resist: 50 } },
    effect: {
      id: 'iron_choir',
      values: { range: 9, each: 7 },
      onTick(world, unit, { key, state, def: { values } }) {
        if ((world.tick + unit.id) % 15 !== 0) return;
        const voices = championsNear(world, unit, values.range, 'enemy').length;
        if (voices === (state.voices ?? 0)) return;
        state.voices = voices;
        setMod(unit, key, { flat: { armor: values.each * voices, resist: values.each * voices } });
      },
    },
  },
  {
    id: 'millstone',
    group: 'finished',
    tags: ['defence', 'health', 'haste'],
    cost: 2700,
    from: ['plated_vest', 'ox_heart', 'metronome'],
    mod: { flat: { armor: 60, health: 300, haste: 15 } },
    effect: {
      id: 'millstone',
      values: { range: 5.5, slow: 0.4, slowTime: 1.2, after: 0.3 },
      onTick(world, unit, { state, def: { values } }) {
        for (const other of world.heroes.length > 0 ? world.heroes : world.units) {
          if (other.team === unit.team || !other.alive || world.time - other.lastDashAt > values.after)
            continue;
          if (other.motion || state[`seen${other.id}`] === other.lastDashAt) continue;
          if (hypot(other.x - unit.x, other.y - unit.y) > values.range) continue;
          state[`seen${other.id}`] = other.lastDashAt;
          applyStatus(world, other, 'slow', values.slowTime, unit, values.slow);
        }
      },
    },
  },
  {
    id: 'oxblood_heart',
    group: 'finished',
    tags: ['health'],
    cost: 3100,
    from: ['giants_rib', 'giants_rib'],
    mod: { flat: { health: 900 } },
    effect: {
      id: 'oxblood_heart',
      values: { range: 10, share: 0.3, least: 3 },
      onHealed(world, unit, amount, over, { def: { values } }) {
        // Two of them next to each other must not feed each other forever.
        const passed = (amount + over) * values.share;
        if (passed < values.least) return;
        let friend: Unit | null = null;
        let closest = Infinity;
        for (const other of championsNear(world, unit, values.range, 'ally')) {
          const gap = hypot(other.x - unit.x, other.y - unit.y);
          if (gap >= closest || other.health >= other.stats.health) continue;
          closest = gap;
          friend = other;
        }
        if (friend) heal(world, friend, passed);
      },
    },
  },
  {
    id: 'thistle_collar',
    group: 'finished',
    tags: ['defence', 'health'],
    cost: 2500,
    from: ['rusted_pin', 'plated_vest'],
    mod: { flat: { armor: 55, health: 350 } },
    effect: {
      id: 'thistle_collar',
      values: { ...WOUND, damage: 12, share: 0.12 },
      afterDamageTaken(world, unit, { cause, source }, _dealt, { def: { values } }) {
        if (cause !== 'attack' || !source.alive || source.def.kind === 'structure') return;
        const amount = values.damage + unit.stats.armor * values.share;
        effectDamage(world, unit, source, { amount, type: 'magic', visual: 'item.thistle' });
        if (source.def.kind !== 'champion') return;
        applyStatus(world, source, 'wound', values.seconds, unit, values.strength);
      },
    },
  },
];
