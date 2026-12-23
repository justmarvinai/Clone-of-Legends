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
