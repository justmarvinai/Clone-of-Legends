import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { interruptCast } from './casting.ts';
import { cancelAttack } from './orders.ts';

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
}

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
  world.grid.nearestWalkable(toX, toY, unit.def.radius, spot);
  unit.motion = {
    forced: false,
    fromX: unit.x,
    fromY: unit.y,
    toX: spot.x,
    toY: spot.y,
    startedAt: world.time,
    duration,
    height,
  };
  unit.path.length = 0;
  world.emit({
    type: 'dash',
    unit: unit.id,
    fromX: unit.x,
    fromY: unit.y,
    toX: spot.x,
    toY: spot.y,
    duration,
  });
}

export function blink(world: World, unit: Unit, toX: number, toY: number): void {
  world.grid.nearestWalkable(toX, toY, unit.def.radius, spot);
  world.emit({ type: 'blink', unit: unit.id, fromX: unit.x, fromY: unit.y, toX: spot.x, toY: spot.y });
  unit.x = spot.x;
  unit.y = spot.y;
  unit.path.length = 0;
  unit.repathAt = 0;
}

/** Pushes a unit away. Terrain stops it. Distance zero with a height is a knock-up. */
export function push(
  world: World,
  unit: Unit,
  dirX: number,
  dirY: number,
  length: number,
  duration: number,
  height: number,
): void {
  if (!unit.alive || unit.def.anchored) return;
  let reach = 0;
  const step = 0.25;
  while (reach < length) {
    const next = Math.min(length, reach + step);
    if (!world.grid.walkable(unit.x + dirX * next, unit.y + dirY * next, unit.def.radius)) break;
    reach = next;
  }
  interruptCast(world, unit);
  cancelAttack(world, unit);
  unit.motion = {
    forced: true,
    fromX: unit.x,
    fromY: unit.y,
    toX: unit.x + dirX * reach,
    toY: unit.y + dirY * reach,
    startedAt: world.time,
    duration,
    height,
  };
  unit.path.length = 0;
}

export function updateMotion(world: World, unit: Unit): void {
  const motion = unit.motion;
  if (!motion) return;
  const t = Math.min(1, (world.time - motion.startedAt) / motion.duration);
  // Fast start, soft landing.
  const eased = 1 - (1 - t) * (1 - t);
  unit.x = motion.fromX + (motion.toX - motion.fromX) * eased;
  unit.y = motion.fromY + (motion.toY - motion.fromY) * eased;
  unit.lift = 4 * motion.height * t * (1 - t);
  if (t < 1) return;
  unit.motion = null;
  unit.lift = 0;
  unit.repathAt = 0;
}
