import { hypot } from '../core/math.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { runsIntoBarrier } from './barriers.ts';
import { interruptCast } from './casting.ts';
import { cancelAttack } from './orders.ts';
import { strengthOf } from './status.ts';

/** A dash, leap, push or knock-up. While it runs, normal walking is off. */
export interface Motion {
  /** True for movement caused by somebody else. The unit cannot act meanwhile. */
  forced: boolean;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  startedAt: number;
  duration: number;
  height: number;
  /** Moves on an arc around this place instead of straight ahead. */
  arc?: Arc;
  /** Constant speed instead of a fast start and a soft landing. */
  steady?: boolean;
  onStep?: MotionHook;
  onEnd?: MotionHook;
}

interface Arc {
  x: number;
  y: number;
  /** Angle at the start, and how far it turns. */
  angle: number;
  turn: number;
  /** Distance to the middle at the start and at the end. */
  near: number;
  far: number;
}

export type MotionHook = (world: World, unit: Unit) => void;

const spot = { x: 0, y: 0 };

/**
 * Own movement ability. Crosses thin walls: a landing point inside terrain moves to the closest free
 * point, which is the far side whenever the dash gets most of the way through.
 */
export function startDash(
  world: World,
  unit: Unit,
  toX: number,
  toY: number,
  duration: number,
  height: number,
): void {
  const share = 1 - Math.min(0.8, strengthOf(unit, 'hobble'));
  toX = unit.x + (toX - unit.x) * share;
  toY = unit.y + (toY - unit.y) * share;
  world.grid.nearestWalkable(toX, toY, unit.def.radius, spot);
  leap(world, unit, spot.x, spot.y, duration, height);
  unit.lastDashAt = world.time;
}

/** Whatever comes next takes over. An own movement that is cut short still cleans up after itself. */
function endMotion(world: World, unit: Unit): void {
  const { motion } = unit;
  if (!motion) return;
  unit.motion = null;
  unit.lift = 0;
  if (!motion.forced) motion.onEnd?.(world, unit);
}

/** Jumps to a place that is known to be free, for example down from a ledge. */
export function leap(
  world: World,
  unit: Unit,
  toX: number,
  toY: number,
  duration: number,
  height: number,
): void {
  endMotion(world, unit);
  unit.motion = {
    forced: false,
    fromX: unit.x,
    fromY: unit.y,
    toX,
    toY,
    startedAt: world.time,
    duration,
    height,
  };
  unit.path.length = 0;
  world.emit({ type: 'dash', unit: unit.id, fromX: unit.x, fromY: unit.y, toX, toY, duration });
}

export function blink(world: World, unit: Unit, toX: number, toY: number): void {
  // Also in the middle of a leap, which would carry the unit back otherwise.
  endMotion(world, unit);
  world.grid.nearestWalkable(toX, toY, unit.def.radius, spot);
  world.emit({ type: 'blink', unit: unit.id, fromX: unit.x, fromY: unit.y, toX: spot.x, toY: spot.y });
  unit.x = spot.x;
  unit.y = spot.y;
  unit.path.length = 0;
  unit.repathAt = 0;
  unit.lastDashAt = world.time;
}

/** Runs straight ahead until the way ends at terrain or at an enemy gate. */
export function startCharge(
  world: World,
  unit: Unit,
  dirX: number,
  dirY: number,
  length: number,
  speed: number,
  onStep: MotionHook,
  onEnd: MotionHook,
): void {
  const share = 1 - Math.min(0.8, strengthOf(unit, 'hobble'));
  const reach = freeWay(world, unit, dirX, dirY, length * share);
  unit.lastDashAt = world.time;
  // Begun in the air above a rock, it ends beside the rock.
  world.grid.nearestWalkable(unit.x + dirX * reach, unit.y + dirY * reach, unit.def.radius, spot);
  const { x: toX, y: toY } = spot;
  const duration = Math.max(0.05, hypot(toX - unit.x, toY - unit.y) / speed);
  endMotion(world, unit);
  unit.motion = {
    forced: false,
    fromX: unit.x,
    fromY: unit.y,
    toX,
    toY,
    startedAt: world.time,
    duration,
    height: 0,
    steady: true,
    onStep,
    onEnd,
  };
  unit.path.length = 0;
  world.emit({ type: 'dash', unit: unit.id, fromX: unit.x, fromY: unit.y, toX, toY, duration });
}

/** How far a unit gets in a straight line. */
function freeWay(world: World, unit: Unit, dirX: number, dirY: number, length: number): number {
  let reach = 0;
  const step = 0.25;
  while (reach < length) {
    const next = Math.min(length, reach + step);
    const x = unit.x + dirX * next;
    const y = unit.y + dirY * next;
    if (!world.grid.walkable(x, y, unit.def.radius)) break;
    if (runsIntoBarrier(world, unit, unit.x + dirX * reach, unit.y + dirY * reach, x, y)) break;
    reach = next;
  }
  return reach;
}

/**
 * Pushes a unit away. Terrain and enemy gates stop it. Distance zero with a height is a knock-up.
 * Returns true when something stood in the way.
 */
export function push(
  world: World,
  unit: Unit,
  dirX: number,
  dirY: number,
  length: number,
  duration: number,
  height: number,
  onEnd?: MotionHook,
): boolean {
  if (!unit.alive || unit.def.anchored) return false;
  const reach = freeWay(world, unit, dirX, dirY, length);
  // Whoever is struck down in the middle of a leap over a wall lands beside it, not in it.
  world.grid.nearestWalkable(unit.x + dirX * reach, unit.y + dirY * reach, unit.def.radius, spot);
  interruptCast(world, unit);
  cancelAttack(world, unit);
  const { x: toX, y: toY } = spot;
  endMotion(world, unit);
  unit.motion = {
    forced: true,
    fromX: unit.x,
    fromY: unit.y,
    toX,
    toY,
    startedAt: world.time,
    duration,
    height,
    onEnd,
  };
  unit.path.length = 0;
  return reach < length - 1e-6;
}

/**
 * Swings a unit around a place in the shorter direction, over everything that stands in between.
 * It lands as close to the goal as the ground allows.
 */
export function swing(
  world: World,
  unit: Unit,
  x: number,
  y: number,
  toX: number,
  toY: number,
  duration: number,
  height: number,
  onEnd?: MotionHook,
): void {
  if (!unit.alive || unit.def.anchored) return;
  push(world, unit, 1, 0, 0, duration, height, onEnd);
  const { motion } = unit;
  if (!motion) return;
  world.grid.nearestWalkable(toX, toY, unit.def.radius, spot);
  motion.toX = spot.x;
  motion.toY = spot.y;
  const angle = Math.atan2(motion.fromY - y, motion.fromX - x);
  const turn = Math.atan2(spot.y - y, spot.x - x) - angle;
  motion.arc = {
    x,
    y,
    angle,
    turn: Math.atan2(Math.sin(turn), Math.cos(turn)),
    near: hypot(motion.fromX - x, motion.fromY - y),
    far: hypot(spot.x - x, spot.y - y),
  };
}

export function updateMotion(world: World, unit: Unit): void {
  const motion = unit.motion;
  if (!motion) return;
  const t = Math.min(1, (world.time - motion.startedAt) / motion.duration);
  // Fast start, soft landing.
  const eased = motion.steady ? t : 1 - (1 - t) * (1 - t);
  unit.x = motion.fromX + (motion.toX - motion.fromX) * eased;
  unit.y = motion.fromY + (motion.toY - motion.fromY) * eased;
  if (motion.arc && t < 1) {
    const { x, y, angle, turn, near, far } = motion.arc;
    const reach = near + (far - near) * eased;
    unit.x = x + Math.cos(angle + turn * eased) * reach;
    unit.y = y + Math.sin(angle + turn * eased) * reach;
  }
  unit.lift = 4 * motion.height * t * (1 - t);
  motion.onStep?.(world, unit);
  if (t < 1 || unit.motion !== motion) return;
  unit.motion = null;
  unit.lift = 0;
  unit.repathAt = 0;
  // A Beacon may have come back to where the leap was going to end.
  const { def } = unit;
  if (!def.anchored && !world.grid.walkable(unit.x, unit.y, def.radius * 0.7)) {
    world.grid.nearestWalkable(unit.x, unit.y, def.radius, spot);
    unit.x = spot.x;
    unit.y = spot.y;
  }
  motion.onEnd?.(world, unit);
}
