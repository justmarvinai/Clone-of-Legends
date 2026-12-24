import { DT, HALF_TURN_TIME, MAX_ATTACK_SPEED } from '../core/constants.ts';
import { hypot, turnToward } from '../core/math.ts';
import { LARGEST } from '../core/neighbours.ts';
import { canStrike, type Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { CRIT_MULTIPLIER, dealDamage, rollCrit } from './damage.ts';
import { cancelAttack, pickTarget } from './orders.ts';
import { launchHoming, type Projectile } from './projectiles.ts';
import { canAttack } from './status.ts';
import { canSee, reveal } from './vision.ts';

/** A started attack still lands when the target slips this far out of range. */
const WINDUP_LEEWAY = 3;
/** Seconds an attacker stays visible to the side it attacks. */
const STRIKE_SHOWS = 0.9;
const around: Unit[] = [];
const TURN_STEP = (Math.PI / HALF_TURN_TIME) * DT;

export function attackInterval(unit: Unit): number {
  return 1 / Math.min(MAX_ATTACK_SPEED, Math.max(0.1, unit.stats.attackSpeed));
}

export function inAttackRange(unit: Unit, target: Unit, leeway = 0): boolean {
  const reach = unit.stats.range + unit.def.radius + target.def.radius + leeway;
  return hypot(target.x - unit.x, target.y - unit.y) <= reach;
}

export function faceToward(unit: Unit, x: number, y: number): void {
  if (unit.facingLocked) return;
  unit.facing = turnToward(unit.facing, Math.atan2(y - unit.y, x - unit.x), TURN_STEP);
}

/** Turns the current order into walking or attacking. */
export function updateCombat(world: World, unit: Unit): void {
  if (unit.cast) {
    unit.walking = false;
    faceToward(unit, unit.x + unit.cast.dirX, unit.y + unit.cast.dirY);
    return;
  }
  if (unit.attackHitsAt > 0) {
    continueAttack(world, unit);
    if (unit.attackHitsAt > 0 && !unit.strafing) return;
  }
  switch (unit.order) {
    case 'idle':
      unit.walking = false;
      return;
    case 'move':
      walkTo(unit, unit.orderX, unit.orderY);
      if (unit.strafing) fireInPassing(world, unit);
      return;
    case 'attack': {
      const target = validTarget(world, unit);
      if (target) {
        engage(world, unit, target, true);
      } else {
        // Keep fighting whoever is close, without running off.
        unit.order = 'attackMove';
        unit.orderX = unit.x;
        unit.orderY = unit.y;
        unit.target = 0;
        unit.walking = false;
      }
      return;
    }
    case 'attackMove': {
      let target = validTarget(world, unit);
      if (!target) {
        target = pickTarget(world, unit);
        unit.target = target?.id ?? 0;
      }
      if (target) engage(world, unit, target, true);
      else walkTo(unit, unit.orderX, unit.orderY);
      return;
    }
    case 'hold': {
      let target = validTarget(world, unit);
      if (!target || !inAttackRange(unit, target)) {
        target = pickTarget(world, unit);
        unit.target = target?.id ?? 0;
      }
      if (target) engage(world, unit, target, false);
      return;
    }
  }
}

function validTarget(world: World, unit: Unit): Unit | null {
  const target = unit.target ? world.unit(unit.target) : undefined;
  return target?.alive && !target.guarded && canSee(world, unit.team, target) ? target : null;
}

function walkTo(unit: Unit, x: number, y: number): void {
  unit.goalX = x;
  unit.goalY = y;
  unit.walking = true;
}

/** Shoots at whoever is in reach without stopping, champions first. */
function fireInPassing(world: World, unit: Unit): void {
  if (!unit.def.attack || !canAttack(unit) || unit.attackHitsAt > 0 || unit.attackReadyAt > world.time)
    return;
  let best: Unit | null = null;
  let bestScore = Infinity;
  for (const other of world.neighbours.near(unit.x, unit.y, unit.stats.range + LARGEST * 2, around)) {
    if (!canStrike(unit, other) || !inAttackRange(unit, other) || !canSee(world, unit.team, other)) continue;
    if (other.def.kind === 'monster' && other.team === 2 && !other.memory.awake) continue;
    const score = hypot(other.x - unit.x, other.y - unit.y) - (other.def.kind === 'champion' ? 100 : 0);
    if (score >= bestScore) continue;
    best = other;
    bestScore = score;
  }
  if (!best) return;
  unit.target = best.id;
  beginAttack(world, unit, best);
}

function beginAttack(world: World, unit: Unit, target: Unit): void {
  const windup = unit.def.attack!.windup * attackInterval(unit);
  unit.attackStartedAt = world.time;
  unit.attackHitsAt = world.time + windup;
  world.emit({ type: 'attackStart', unit: unit.id, target: target.id, windup });
}

function engage(world: World, unit: Unit, target: Unit, chase: boolean): void {
  if (!inAttackRange(unit, target)) {
    unit.walking = chase;
    // A structure is as solid as rock: walk to the side of it that faces the unit.
    const { x, y } = target;
    const solid = target.def.kind === 'structure' ? unit.def.radius + target.def.radius : 0;
    const share = solid / (hypot(unit.x - x, unit.y - y) || 1);
    unit.goalX = x + (unit.x - x) * share;
    unit.goalY = y + (unit.y - y) * share;
    return;
  }
  unit.walking = false;
  unit.path.length = 0;
  faceToward(unit, target.x, target.y);
  if (!unit.def.attack || !canAttack(unit) || unit.attackReadyAt > world.time) return;
  if (unit.attackHitsAt === 0) beginAttack(world, unit, target);
}

function continueAttack(world: World, unit: Unit): void {
  const target = validTarget(world, unit);
  if (!target || !canAttack(unit) || !inAttackRange(unit, target, WINDUP_LEEWAY)) {
    cancelAttack(world, unit);
    return;
  }
  if (!unit.strafing) unit.walking = false;
  faceToward(unit, target.x, target.y);
  if (world.time + 1e-9 < unit.attackHitsAt) return;
  unit.attackHitsAt = 0;
  unit.attackReadyAt = unit.attackStartedAt + attackInterval(unit);
  unit.attackCount++;
  world.emit({ type: 'attackLaunch', unit: unit.id, target: target.id });
  unit.stealthUntil = 0;
  // Whoever strikes out of the brush gives itself away.
  if (target.team !== 2 && unit.team !== 2) reveal(world, unit, target.team, STRIKE_SHOWS);
  const crit = rollCrit(world, unit);
  for (const effect of unit.effects) {
    if (effect.def.onAttackLaunch?.(world, unit, target, crit, effect)) return;
  }
  const attack = unit.def.attack!;
  if (attack.projectileSpeed > 0) {
    const shot = launchHoming(world, unit, target, attack.projectileSpeed, attack.visual, landAttack);
    shot.crit = crit;
  } else {
    strike(world, unit, target, crit, attack.visual);
  }
}

function landAttack(world: World, shot: Projectile, target: Unit): void {
  strike(world, shot.source, target, shot.crit, shot.visual);
}

/** An attack arrives. `share` is for those behind the real target, who only feel a part of the blow. */
export function strike(
  world: World,
  unit: Unit,
  target: Unit,
  crit: boolean,
  visual: string,
  share = 1,
): void {
  const dx = target.x - unit.x;
  const dy = target.y - unit.y;
  const length = hypot(dx, dy) || 1;
  if (share === 1)
    for (const effect of unit.effects.slice()) effect.def.onAttackHit?.(world, unit, target, effect);
  dealDamage(world, {
    source: unit,
    target,
    amount: unit.stats.attack * (crit ? CRIT_MULTIPLIER : 1) * share,
    type: 'physical',
    crit,
    cause: 'attack',
    area: false,
    visual,
    dirX: dx / length,
    dirY: dy / length,
  });
}
