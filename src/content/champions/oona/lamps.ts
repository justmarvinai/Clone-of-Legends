import { alliesInCircle } from '../../../sim/abilities/blocks.ts';
import { addEffect, type EffectDef } from '../../../sim/core/effects.ts';
import { segmentDistance } from '../../../sim/core/math.ts';
import { abilityIn, type Unit } from '../../../sim/core/unit.ts';
import type { World } from '../../../sim/core/world.ts';
import { heal } from '../../../sim/systems/damage.ts';
import { MAX_LEVEL } from '../../../sim/systems/levels.ts';

/** Two lamps this close to each other are joined by a line of light. The picture draws it, too. */
export const LINK = 9;

const values = {
  radius: 4.6,
  every: 0.5,
  heal: 2.2,
  perLevel: 0.45,
  power: 0.012,
  lineWidth: 1.9,
  apexSight: 8,
};

/** All lamps she has standing, the oldest one first. */
export function lampsOf(world: World, unit: Unit): Unit[] {
  return world.units.filter(({ alive, owner, def }) => alive && owner === unit.id && def.id === 'oona.lamp');
}

/** The closest of her lamps to a place, or null when none is within reach. */
export function lampNear(world: World, unit: Unit, x: number, y: number, reach: number): Unit | null {
  let best: Unit | null = null;
  let bestGap = reach;
  for (const lamp of world.units) {
    if (!lamp.alive || lamp.owner !== unit.id || lamp.def.id !== 'oona.lamp') continue;
    const gap = Math.hypot(lamp.x - x, lamp.y - y);
    if (gap > bestGap) continue;
    best = lamp;
    bestGap = gap;
  }
  return best;
}

/** Walks along a line of light. Each rank of Light the Way is one stack. */
const guided: EffectDef = {
  id: 'oona.guided',
  badge: 'good',
  values: {},
  mod: { percent: { moveSpeed: 0.05 } },
  maxStacks: 6,
};

/** Friends near a lamp recover, and hurry along the lines between two lamps. */
export const warmGlow: EffectDef = {
  id: 'oona.warm_glow',
  values,
  onTick(world, unit, { state }) {
    if (world.tick % 6 !== 0) return;
    const lamps = lampsOf(world, unit);
    if (lamps.length === 0) return;
    if (unit.level >= MAX_LEVEL) for (const lamp of lamps) lamp.stats.sight = values.apexSight;
    guide(world, unit, lamps);
    if (world.time < (state.next ?? 0)) return;
    state.next = world.time + values.every;
    const amount =
      (values.heal + values.perLevel * (unit.level - 1) + values.power * unit.stats.power) * values.every;
    const warmed = new Set<Unit>();
    for (const { x, y } of lamps) {
      for (const ally of alliesInCircle(world, unit, x, y, values.radius)) {
        if (ally.def.kind !== 'champion' || warmed.has(ally)) continue;
        warmed.add(ally);
        if (ally.health < ally.stats.health) heal(world, ally, amount);
      }
    }
  },
};

function guide(world: World, unit: Unit, lamps: readonly Unit[]): void {
  const rank = abilityIn(unit, 'W')?.rank ?? 0;
  for (let i = 0; i < lamps.length; i++) {
    for (let k = i + 1; k < lamps.length; k++) {
      const [a, b] = [lamps[i], lamps[k]];
      if (Math.hypot(a.x - b.x, a.y - b.y) > LINK) continue;
      for (const ally of world.units) {
        if (!ally.alive || ally.team !== unit.team || ally.def.kind !== 'champion') continue;
        if (segmentDistance(ally.x, ally.y, a.x, a.y, b.x, b.y) > values.lineWidth) continue;
        addEffect(world, ally, guided, { duration: 0.8, stacks: rank + 2, source: unit });
      }
    }
  }
}
