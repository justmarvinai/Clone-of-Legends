import { makeContext } from '../abilities/context.ts';
import type { RejectReason } from '../core/commands.ts';
import { COOLDOWN_BUFFER, type Slot } from '../core/constants.ts';
import { atRank, type TargetSide } from '../core/defs.ts';
import { hypot } from '../core/math.ts';
import { type AbilityState, abilityIn, type Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { spendItem } from './items.ts';
import { applyCommand, cancelAttack } from './orders.ts';
import { canCast, canDash } from './status.ts';
import { canSee } from './vision.ts';

/** An aimed ability takes the closest fitting unit this near to the cursor. */
const AIM_HELP = 3;
/** Extra time a waiting cast stays valid after the moment it was waiting for. */
const QUEUE_GRACE = 0.3;

export function cooldownOf(unit: Unit, ability: AbilityState): number {
  return (atRank(ability.def.cooldown, ability.rank) * 100) / (100 + unit.stats.haste);
}

function whyNot(world: World, unit: Unit, ability: AbilityState): RejectReason | null {
  if (ability.rank === 0) return 'locked';
  if (!canCast(unit) && !ability.def.whileControlled) return 'controlled';
  if (ability.def.mobility && !canDash(unit)) return 'grounded';
  const reason = ability.def.whyNot?.(world, unit);
  if (reason) return reason;
  if (!world.freeMana(unit) && unit.mana < atRank(ability.def.mana, ability.rank)) return 'mana';
  if (ability.readyAt > world.time) return 'cooldown';
  return null;
}

export function requestCast(world: World, unit: Unit, slot: Slot, x: number, y: number, target = 0): void {
  const ability = abilityIn(unit, slot);
  if (!ability) return;
  if (canCast(unit) && ability.def.recast?.(world, unit)) return;
  if (unit.cast && ability.rank > 0) {
    unit.queuedCast = { slot, x, y, target, until: unit.cast.releaseAt + QUEUE_GRACE };
    return;
  }
  const reason = whyNot(world, unit, ability);
  if (reason === 'cooldown' && ability.readyAt - world.time <= COOLDOWN_BUFFER) {
    unit.queuedCast = { slot, x, y, target, until: ability.readyAt + QUEUE_GRACE };
  } else if (reason) {
    world.emit({ type: 'castRejected', unit: unit.id, slot, reason });
  } else {
    beginCast(world, unit, ability, x, y, target);
  }
}

function fits(unit: Unit, other: Unit, side: TargetSide): boolean {
  const { kind } = other.def;
  if (side === 'friend') return other.team === unit.team && kind === 'champion';
  if (side === 'ally') return other.team === unit.team && other !== unit && kind === 'champion';
  if (other.team === unit.team || other.guarded) return false;
  if (side === 'rival') return kind === 'champion';
  if (side === 'prey') return kind === 'monster' || kind === 'minion';
  return kind !== 'structure' && kind !== 'ward';
}

/** The unit an aimed ability means: the one under the cursor, or the closest one next to it. */
export function aimedUnit(
  world: World,
  unit: Unit,
  side: TargetSide,
  x: number,
  y: number,
  wanted: number,
): Unit | null {
  const exact = wanted ? world.unit(wanted) : undefined;
  if (exact?.alive && fits(unit, exact, side) && canSee(world, unit.team, exact)) return exact;
  let best: Unit | null = null;
  let bestGap = AIM_HELP;
  for (const other of world.units) {
    if (!other.alive || !fits(unit, other, side)) continue;
    const gap = hypot(other.x - x, other.y - y) - other.def.radius;
    if (gap >= bestGap || !canSee(world, unit.team, other)) continue;
    best = other;
    bestGap = gap;
  }
  return best ?? (side === 'friend' ? unit : null);
}

function beginCast(
  world: World,
  unit: Unit,
  ability: AbilityState,
  x: number,
  y: number,
  wanted: number,
): void {
  const { targeting } = ability.def;
  let target: Unit | null = null;
  if (targeting.shape === 'unit') {
    target = aimedUnit(world, unit, targeting.side, x, y, wanted);
    const range = atRank(ability.def.values[targeting.range], ability.rank);
    const gap = target ? hypot(target.x - unit.x, target.y - unit.y) - target.def.radius : Infinity;
    if (!target || gap > range + unit.def.radius) {
      const reason = target ? 'range' : 'target';
      world.emit({ type: 'castRejected', unit: unit.id, slot: ability.slot, reason });
      return;
    }
    x = target.x;
    y = target.y;
  }
  // The interrupted attack is not used up: it can start again right after the cast.
  cancelAttack(world, unit);
  unit.queuedCast = null;
  const dx = x - unit.x;
  const dy = y - unit.y;
  const length = hypot(dx, dy);
  const dirX = length > 1e-4 ? dx / length : Math.cos(unit.facing);
  const dirY = length > 1e-4 ? dy / length : Math.sin(unit.facing);
  const { windup } = ability.def;
  unit.cast = { ability, startedAt: world.time, releaseAt: world.time + windup, x, y, dirX, dirY, target };
  if (!ability.def.channel) unit.stealthUntil = 0;
  // The start hook may still change how long it takes.
  ability.def.onStart?.(makeContext(world, unit, unit.cast));
  world.emit({
    type: 'castStart',
    unit: unit.id,
    slot: ability.slot,
    ability: ability.def.id,
    x,
    y,
    dirX,
    dirY,
    windup: unit.cast.releaseAt - world.time,
  });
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
    const length = hypot(dx, dy);
    if (length > range) {
      cast.x = unit.x + (dx / length) * range;
      cast.y = unit.y + (dy / length) * range;
    }
  }
  // A rank gained during the wind-up makes the cast dearer than what was asked for at its start.
  if (!world.freeMana(unit)) unit.mana = Math.max(0, unit.mana - atRank(ability.def.mana, ability.rank));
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
  for (const effect of unit.effects.slice()) effect.def.onCast?.(world, unit, ability, effect);
  spendItem(world, unit, ability);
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
    beginCast(world, unit, ability, queued.x, queued.y, queued.target);
  }
}
