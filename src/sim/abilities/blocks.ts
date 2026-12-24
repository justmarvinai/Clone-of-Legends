/** Building blocks shared by ability scripts. New mechanics become blocks here, not special cases elsewhere. */
import type { StatMod } from '../core/defs.ts';
import { addEffect, type EffectDef } from '../core/effects.ts';
import { segmentDistance } from '../core/math.ts';
import { canStrike, setMod, type Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { type DamageType, dealDamage } from '../systems/damage.ts';

export interface AbilityHit {
  amount: number;
  type: DamageType;
  visual: string;
  dirX?: number;
  dirY?: number;
  /** Set for hits that strike everybody in a place. */
  area?: boolean;
}

export function abilityDamage(world: World, source: Unit, target: Unit, hit: AbilityHit): number {
  return dealDamage(world, {
    source,
    target,
    amount: hit.amount,
    type: hit.type,
    crit: false,
    cause: 'ability',
    area: hit.area ?? false,
    visual: hit.visual,
    dirX: hit.dirX ?? 0,
    dirY: hit.dirY ?? 0,
  });
}

/** Extra damage from an item, Oath, buff or passive. It never sets off further extras. */
export function effectDamage(world: World, source: Unit, target: Unit, hit: AbilityHit): number {
  const gap = Math.hypot(target.x - source.x, target.y - source.y) || 1;
  return dealDamage(world, {
    source,
    target,
    amount: hit.amount,
    type: hit.type,
    crit: false,
    cause: 'effect',
    area: hit.area ?? false,
    visual: hit.visual,
    dirX: hit.dirX ?? (target.x - source.x) / gap,
    dirY: hit.dirY ?? (target.y - source.y) / gap,
  });
}

/** Living friends that touch a circle, the unit itself included. */
export function alliesInCircle(world: World, source: Unit, x: number, y: number, radius: number): Unit[] {
  return world.units.filter(
    (unit) =>
      unit.alive &&
      unit.team === source.team &&
      unit.def.kind !== 'structure' &&
      unit.def.kind !== 'ward' &&
      Math.hypot(unit.x - x, unit.y - y) <= radius + unit.def.radius,
  );
}

/** Closest living enemy inside a cone, measured from (x, y). `spread` is the full opening angle. */
export function closestInCone(
  world: World,
  source: Unit,
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  range: number,
  spread: number,
  exclude: Unit,
): Unit | null {
  const limit = Math.cos(spread / 2);
  let best: Unit | null = null;
  let bestGap = Infinity;
  for (const unit of world.units) {
    if (unit === exclude || !canStrike(source, unit)) continue;
    const dx = unit.x - x;
    const dy = unit.y - y;
    const gap = Math.hypot(dx, dy);
    if (gap - unit.def.radius > range || gap >= bestGap) continue;
    if (gap > 1e-4 && (dx * dirX + dy * dirY) / gap < limit) continue;
    best = unit;
    bestGap = gap;
  }
  return best;
}

/** Living enemies that touch a circle. */
export function enemiesInCircle(world: World, source: Unit, x: number, y: number, radius: number): Unit[] {
  return world.units.filter(
    (unit) => canStrike(source, unit) && Math.hypot(unit.x - x, unit.y - y) <= radius + unit.def.radius,
  );
}

/** Living enemies in front of a unit. `spread` is the full opening angle. */
export function enemiesInCone(
  world: World,
  source: Unit,
  dirX: number,
  dirY: number,
  range: number,
  spread: number,
): Unit[] {
  return enemiesInCircle(world, source, source.x, source.y, range).filter((unit) => {
    const dx = unit.x - source.x;
    const dy = unit.y - source.y;
    const gap = Math.hypot(dx, dy);
    if (gap < unit.def.radius + source.def.radius) return true;
    // Whoever is touched by the edge of the cone is hit, so the body counts as an angle too.
    const width = Math.asin(Math.min(1, unit.def.radius / gap));
    return Math.acos(Math.max(-1, Math.min(1, (dx * dirX + dy * dirY) / gap))) <= spread / 2 + width;
  });
}

/** Living enemies that touch a straight strip, the closest one first. */
export function enemiesOnLine(
  world: World,
  source: Unit,
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  length: number,
  width: number,
): Unit[] {
  const along = (unit: Unit) => (unit.x - x) * dirX + (unit.y - y) * dirY;
  const reach = width / 2;
  return world.units
    .filter(
      (unit) =>
        canStrike(source, unit) &&
        segmentDistance(unit.x, unit.y, x, y, x + dirX * length, y + dirY * length) <=
          reach + unit.def.radius,
    )
    .sort((a, b) => along(a) - along(b));
}

/** Tells the client about an effect that happens at once. */
export function burst(
  world: World,
  source: Unit,
  visual: string,
  radius: number,
  at: { x: number; y: number; dirX?: number; dirY?: number } = source,
): void {
  const { x, y, dirX = Math.cos(source.facing), dirY = Math.sin(source.facing) } = at;
  world.emit({ type: 'burst', unit: source.id, visual, x, y, dirX, dirY, radius });
}

const BOOST: EffectDef = { id: 'boost', values: {} };

/** Other stats for a while. The same key again replaces the old values and restarts the time. */
export function boost(
  world: World,
  unit: Unit,
  key: string,
  mod: StatMod,
  seconds: number,
  source: Unit = unit,
): void {
  addEffect(world, unit, BOOST, { key, duration: seconds, source });
  setMod(unit, key, mod);
}
