import { makeContext } from '../abilities/context.ts';
import type { RejectReason } from '../core/commands.ts';
import { COOLDOWN_BUFFER, type Slot } from '../core/constants.ts';
import { atRank } from '../core/defs.ts';
import { type AbilityState, abilityIn, type Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { applyCommand, cancelAttack } from './orders.ts';
import { canCast, canDash } from './status.ts';

/** Extra time a waiting cast stays valid after the moment it was waiting for. */
const QUEUE_GRACE = 0.3;

export function cooldownOf(unit: Unit, ability: AbilityState): number {
  return (atRank(ability.def.cooldown, ability.rank) * 100) / (100 + unit.stats.haste);
}

function whyNot(world: World, unit: Unit, ability: AbilityState): RejectReason | null {
  if (ability.rank === 0) return 'locked';
  if (!canCast(unit)) return 'controlled';
  if (ability.def.mobility && !canDash(unit)) return 'grounded';
  if (!world.freeMana(unit) && unit.mana < atRank(ability.def.mana, ability.rank)) return 'mana';
  if (ability.readyAt > world.time) return 'cooldown';
  return null;
}

export function requestCast(world: World, unit: Unit, slot: Slot, x: number, y: number): void {
  const ability = abilityIn(unit, slot);
  if (!ability) return;
  if (canCast(unit) && ability.def.recast?.(world, unit)) return;
  if (unit.cast && ability.rank > 0) {
    unit.queuedCast = { slot, x, y, until: unit.cast.releaseAt + QUEUE_GRACE };
    return;
  }
  const reason = whyNot(world, unit, ability);
  if (reason === 'cooldown' && ability.readyAt - world.time <= COOLDOWN_BUFFER) {
    unit.queuedCast = { slot, x, y, until: ability.readyAt + QUEUE_GRACE };
  } else if (reason) {
    world.emit({ type: 'castRejected', unit: unit.id, slot, reason });
  } else {
    beginCast(world, unit, ability, x, y);
  }
}

function beginCast(world: World, unit: Unit, ability: AbilityState, x: number, y: number): void {
  // The interrupted attack is not used up: it can start again right after the cast.
  cancelAttack(world, unit);
  unit.queuedCast = null;
  const dx = x - unit.x;
  const dy = y - unit.y;
  const length = Math.hypot(dx, dy);
  const dirX = length > 1e-4 ? dx / length : Math.cos(unit.facing);
  const dirY = length > 1e-4 ? dy / length : Math.sin(unit.facing);
  const { windup } = ability.def;
  unit.cast = { ability, startedAt: world.time, releaseAt: world.time + windup, x, y, dirX, dirY };
  world.emit({
    type: 'castStart',
    unit: unit.id,
    slot: ability.slot,
    ability: ability.def.id,
    dirX,
    dirY,
    windup,
  });
  ability.def.onStart?.(makeContext(world, unit, unit.cast));
  if (windup === 0) releaseCast(world, unit);
}

function releaseCast(world: World, unit: Unit): void {
  const cast = unit.cast;
  if (!cast) return;
  const { ability } = cast;
  const { targeting } = ability.def;
  // The origin may have moved during the wind-up, so the target point is resolved now.
  if (targeting.shape === 'circle' || targeting.shape === 'gate' || targeting.shape === 'vice') {
    const range = atRank(ability.def.values[targeting.range], ability.rank);
    const dx = cast.x - unit.x;
    const dy = cast.y - unit.y;
    const length = Math.hypot(dx, dy);
    if (length > range) {
      cast.x = unit.x + (dx / length) * range;
      cast.y = unit.y + (dy / length) * range;
    }
  }
  if (!world.freeMana(unit)) unit.mana -= atRank(ability.def.mana, ability.rank);
  startCooldown(world, unit, ability, cooldownOf(unit, ability));
  unit.facing = Math.atan2(cast.dirY, cast.dirX);
  unit.cast = null;
  world.emit({
    type: 'castRelease',
    unit: unit.id,
    slot: ability.slot,
    ability: ability.def.id,
    x: cast.x,
    y: cast.y,
    dirX: cast.dirX,
    dirY: cast.dirY,
  });
  ability.def.onRelease(makeContext(world, unit, cast));
  resume(world, unit);
}

function startCooldown(world: World, unit: Unit, ability: AbilityState, seconds: number): void {
  const duration = world.noCooldowns(unit) ? 0 : seconds;
  ability.duration = duration;
  ability.readyAt = world.time + duration;
}

/** After a cast: the order given meanwhile, or the old one from the new position. */
function resume(world: World, unit: Unit): void {
  unit.repathAt = 0;
  const { buffered } = unit;
  unit.buffered = null;
  if (buffered) applyCommand(world, unit, buffered);
}

export function interruptCast(world: World, unit: Unit): void {
  const cast = unit.cast;
  if (!cast) return;
  const { ability } = cast;
  if (ability.def.interrupted) {
    startCooldown(world, unit, ability, cooldownOf(unit, ability) * ability.def.interrupted);
  }
  unit.cast = null;
  world.emit({ type: 'castCancel', unit: unit.id, slot: ability.slot });
  resume(world, unit);
}

export function updateCasting(world: World, unit: Unit): void {
  if (unit.cast && unit.cast.releaseAt <= world.time + 1e-9) releaseCast(world, unit);
  const queued = unit.queuedCast;
  if (!queued || unit.cast) return;
  const ability = abilityIn(unit, queued.slot);
  if (!ability || queued.until < world.time) {
    unit.queuedCast = null;
  } else if (whyNot(world, unit, ability) === null) {
    beginCast(world, unit, ability, queued.x, queued.y);
  }
}
