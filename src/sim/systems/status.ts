import type { Control } from '../core/effects.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { interruptCast } from './casting.ts';

export type StatusKind =
  | 'slow'
  | 'root'
  | 'silence'
  | 'stun'
  | 'fear'
  | 'ground'
  | 'disarm'
  /** Healing is weaker by the strength. */
  | 'wound'
  /** Dashes are shorter by the strength. */
  | 'hobble';

export interface Status {
  kind: StatusKind;
  source: number;
  until: number;
  /** Share that is lost: speed for slows, healing for wounds, length for hobbles. Other kinds ignore it. */
  strength: number;
}

const MIN_SPEED_SHARE = 0.2;
/** Kinds that take away control over the own champion. Items and Oaths react to these. */
const CONTROL: readonly StatusKind[] = ['slow', 'root', 'silence', 'stun', 'fear', 'ground', 'disarm'];

export function isControl(kind: StatusKind): boolean {
  return CONTROL.includes(kind);
}

export function applyStatus(
  world: World,
  target: Unit,
  kind: StatusKind,
  duration: number,
  source: Unit,
  strength = 1,
): void {
  if (!target.alive || target.def.kind === 'structure' || target.def.kind === 'ward') return;
  const control: Control = { kind, duration, strength };
  if (isControl(kind)) {
    for (const effect of target.effects) effect.def.onControlled?.(world, target, source, control, effect);
    for (const effect of source.effects) effect.def.onControl?.(world, source, target, control, effect);
    control.duration *= 1 - Math.min(0.8, target.stats.tenacity);
    if (kind === 'slow') control.strength *= 1 - Math.min(0.9, target.stats.slowResist);
    if (control.duration <= 0) return;
    noteFight(world, source, target);
  } else {
    const same = target.statuses.find((old) => old.kind === kind && old.strength === strength);
    if (same) {
      same.until = Math.max(same.until, world.time + duration);
      return;
    }
  }
  target.statuses.push({
    kind,
    source: source.id,
    until: world.time + control.duration,
    strength: control.strength,
  });
  world.emit({ type: 'status', unit: target.id, kind, duration: control.duration });
  if (kind === 'stun' || kind === 'silence' || kind === 'fear') interruptCast(world, target);
}

/** Two units fight: both are in combat, and a champion who hurts a champion is remembered. */
export function noteFight(world: World, source: Unit, target: Unit): void {
  if (source === target) return;
  source.lastFoughtAt = target.lastFoughtAt = world.time;
  if (source.hero && target.hero && source.team !== target.team)
    target.hero.hurtBy.set(source.id, world.time);
}

export function hasStatus(unit: Unit, kind: StatusKind): boolean {
  for (const status of unit.statuses) if (status.kind === kind) return true;
  return false;
}

/** Strongest status of a kind, 0 when there is none. */
export function strengthOf(unit: Unit, kind: StatusKind): number {
  let most = 0;
  for (const status of unit.statuses) if (status.kind === kind) most = Math.max(most, status.strength);
  return most;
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
  return unit.stats.moveSpeed * Math.max(MIN_SPEED_SHARE, 1 - strengthOf(unit, 'slow'));
}

/** Takes everything away that hinders the unit. */
export function cleanse(unit: Unit): void {
  for (let i = unit.statuses.length - 1; i >= 0; i--) {
    if (unit.statuses[i].source !== unit.id) unit.statuses.splice(i, 1);
  }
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
