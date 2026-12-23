import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { interruptCast } from './casting.ts';

export type StatusKind = 'slow' | 'root' | 'silence' | 'stun' | 'fear' | 'ground' | 'disarm';

export interface Status {
  kind: StatusKind;
  source: number;
  until: number;
  /** Slow: share of move speed lost. Other kinds ignore it. */
  strength: number;
}

const MIN_SPEED_SHARE = 0.2;

export function applyStatus(
  world: World,
  target: Unit,
  kind: StatusKind,
  duration: number,
  source: Unit,
  strength = 1,
): void {
  if (!target.alive) return;
  const lasting = duration * (1 - Math.min(0.8, target.stats.tenacity));
  target.statuses.push({ kind, source: source.id, until: world.time + lasting, strength });
  world.emit({ type: 'status', unit: target.id, kind, duration: lasting });
  if (kind === 'stun' || kind === 'silence' || kind === 'fear') interruptCast(world, target);
}

export function hasStatus(unit: Unit, kind: StatusKind): boolean {
  for (const status of unit.statuses) if (status.kind === kind) return true;
  return false;
}

function hasAny(unit: Unit, a: StatusKind, b: StatusKind, c: StatusKind): boolean {
  for (const { kind } of unit.statuses) if (kind === a || kind === b || kind === c) return true;
  return false;
}

/** A knock-up or push owns the unit until it ends. */
export function isAirborne(unit: Unit): boolean {
  return unit.motion?.forced === true;
}

export function canMove(unit: Unit): boolean {
  return unit.motion === null && !hasAny(unit, 'root', 'stun', 'fear');
}

export function canAttack(unit: Unit): boolean {
  return unit.motion === null && !hasAny(unit, 'stun', 'fear', 'disarm');
}

export function canCast(unit: Unit): boolean {
  return !isAirborne(unit) && !hasAny(unit, 'stun', 'silence', 'fear');
}

export function canDash(unit: Unit): boolean {
  return !hasAny(unit, 'root', 'ground', 'stun');
}

/** Only the strongest slow counts. */
export function currentSpeed(unit: Unit): number {
  let slow = 0;
  for (const status of unit.statuses) if (status.kind === 'slow') slow = Math.max(slow, status.strength);
  return unit.stats.moveSpeed * Math.max(MIN_SPEED_SHARE, 1 - slow);
}

export function updateStatuses(world: World, unit: Unit): void {
  const list = unit.statuses;
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].until <= world.time) list.splice(i, 1);
  }
  const shields = unit.shields;
  for (let i = shields.length - 1; i >= 0; i--) {
    if (shields[i].until <= world.time || shields[i].amount <= 0) shields.splice(i, 1);
  }
}
