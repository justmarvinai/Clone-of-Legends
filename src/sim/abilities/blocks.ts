/** Building blocks shared by ability scripts. New mechanics become blocks here, not special cases elsewhere. */
import { isEnemy, type Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { type DamageType, dealDamage } from '../systems/damage.ts';

export interface AbilityHit {
  amount: number;
  type: DamageType;
  visual: string;
  dirX?: number;
  dirY?: number;
}

export function abilityDamage(world: World, source: Unit, target: Unit, hit: AbilityHit): number {
  return dealDamage(world, {
    source,
    target,
    amount: hit.amount,
    type: hit.type,
    crit: false,
    fromAttack: false,
    visual: hit.visual,
    dirX: hit.dirX ?? 0,
    dirY: hit.dirY ?? 0,
  });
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
    if (unit === exclude || !unit.alive || !isEnemy(source, unit)) continue;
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
    (unit) =>
      unit.alive && isEnemy(source, unit) && Math.hypot(unit.x - x, unit.y - y) <= radius + unit.def.radius,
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
