import { DT } from '../core/constants.ts';
import { distance, hypot, segmentDistance } from '../core/math.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';

/** A straight gate. The other teams cannot walk through it, its own team can. Screens stop shots instead. */
export interface Barrier {
  id: number;
  visual: string;
  source: Unit;
  x: number;
  y: number;
  /** Direction across the gate. The gate itself runs at a right angle to it. */
  dirX: number;
  dirY: number;
  half: number;
  thickness: number;
  since: number;
  until: number;
  /** Units per second along the direction, until `slideUntil`. */
  slide: number;
  slideUntil: number;
  /** Stops enemy shots that come from the front, and nobody's feet. */
  screen: boolean;
}

export interface BarrierOptions {
  visual: string;
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  width: number;
  duration: number;
  thickness?: number;
  slide?: number;
  slideTime?: number;
  screen?: boolean;
}

/** Furthest a gate moves somebody per tick. Faster than any gate slides. */
const MAX_PUSH = 0.35;
const CLEARANCE = 0.3;

export function createBarrier(world: World, source: Unit, options: BarrierOptions): Barrier {
  const barrier: Barrier = {
    id: world.nextId(),
    visual: options.visual,
    source,
    x: options.x,
    y: options.y,
    dirX: options.dirX,
    dirY: options.dirY,
    half: options.width / 2,
    thickness: options.thickness ?? 0.5,
    since: world.time,
    until: world.time + options.duration,
    slide: options.slide ?? 0,
    slideUntil: world.time + (options.slideTime ?? 0),
    screen: options.screen ?? false,
  };
  world.barriers.push(barrier);
  rethink(world, barrier);
  return barrier;
}

/** Enemies look for a new way when a gate appears or disappears. */
function rethink(world: World, barrier: Barrier): void {
  for (const unit of world.units) if (unit.team !== barrier.source.team && unit.walking) unit.repathAt = 0;
}

function stops(barrier: Barrier, unit: Unit): boolean {
  return !barrier.screen && unit.team !== barrier.source.team;
}

/** The screen at which a shot of a team ends that flies from one point to the next. */
export function screenBetween(
  world: World,
  team: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): Barrier | null {
  for (const barrier of world.barriers) {
    if (!barrier.screen || barrier.source.team === team) continue;
    // Only what comes from the front counts.
    if ((bx - ax) * barrier.dirX + (by - ay) * barrier.dirY >= 0) continue;
    if (crosses(barrier, 0, ax, ay, bx, by)) return barrier;
  }
  return null;
}

function gapTo(barrier: Barrier, x: number, y: number): number {
  const ex = -barrier.dirY * barrier.half;
  const ey = barrier.dirX * barrier.half;
  return segmentDistance(x, y, barrier.x - ex, barrier.y - ey, barrier.x + ex, barrier.y + ey);
}

/** Whether going from one point to the next would press the unit into a gate that stops it. */
export function runsIntoBarrier(
  world: World,
  unit: Unit,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): boolean {
  for (const barrier of world.barriers) {
    if (!stops(barrier, unit)) continue;
    const gap = gapTo(barrier, toX, toY);
    if (gap < unit.def.radius + barrier.thickness / 2 && gap < gapTo(barrier, fromX, fromY)) return true;
  }
  return false;
}

export function updateBarriers(world: World): void {
  const { barriers } = world;
  for (let i = barriers.length - 1; i >= 0; i--) {
    const barrier = barriers[i];
    if (barrier.until <= world.time) {
      barriers.splice(i, 1);
      rethink(world, barrier);
      continue;
    }
    if (world.time < barrier.slideUntil) {
      barrier.x += barrier.dirX * barrier.slide * DT;
      barrier.y += barrier.dirY * barrier.slide * DT;
    }
    for (const unit of world.units) {
      if (!unit.alive || unit.motion || unit.def.anchored || !stops(barrier, unit)) continue;
      holdBack(world, barrier, unit);
    }
  }
}

/** Moves a unit that touches the gate out on the side where it stands. */
function holdBack(world: World, barrier: Barrier, unit: Unit): void {
  const dx = unit.x - barrier.x;
  const dy = unit.y - barrier.y;
  const alongX = -barrier.dirY;
  const alongY = barrier.dirX;
  const along = Math.max(-barrier.half, Math.min(barrier.half, dx * alongX + dy * alongY));
  let awayX = dx - alongX * along;
  let awayY = dy - alongY * along;
  let gap = hypot(awayX, awayY);
  const need = unit.def.radius + barrier.thickness / 2;
  if (gap >= need) return;
  const missing = Math.min(MAX_PUSH, need - gap);
  if (gap < 1e-4) {
    awayX = barrier.dirX;
    awayY = barrier.dirY;
    gap = 1;
  }
  const x = unit.x + (awayX / gap) * missing;
  const y = unit.y + (awayY / gap) * missing;
  if (!world.grid.walkable(x, y, unit.def.radius)) return;
  unit.x = x;
  unit.y = y;
}

/** Adds a waypoint around the closer end wherever a path would cross a gate that stops the unit. */
export function routeAroundBarriers(world: World, unit: Unit, path: number[]): void {
  for (const barrier of world.barriers) {
    if (!stops(barrier, unit)) continue;
    const need = unit.def.radius + barrier.thickness / 2;
    let fromX = unit.x;
    let fromY = unit.y;
    for (let i = 0; i < path.length; i += 2) {
      const toX = path[i];
      const toY = path[i + 1];
      if (crosses(barrier, need, fromX, fromY, toX, toY)) {
        const reach = barrier.half + need + CLEARANCE;
        let best = Infinity;
        let bestX = 0;
        let bestY = 0;
        for (const side of [1, -1]) {
          const x = barrier.x - barrier.dirY * reach * side;
          const y = barrier.y + barrier.dirX * reach * side;
          if (!world.grid.walkable(x, y, unit.def.radius)) continue;
          const length = distance(fromX, fromY, x, y) + distance(x, y, toX, toY);
          if (length < best) {
            best = length;
            bestX = x;
            bestY = y;
          }
        }
        if (best < Infinity) path.splice(i, 0, bestX, bestY);
        break;
      }
      fromX = toX;
      fromY = toY;
    }
  }
}

function crosses(barrier: Barrier, need: number, ax: number, ay: number, bx: number, by: number): boolean {
  const before = (ax - barrier.x) * barrier.dirX + (ay - barrier.y) * barrier.dirY;
  const after = (bx - barrier.x) * barrier.dirX + (by - barrier.y) * barrier.dirY;
  if (before * after > 0) return false;
  const t = before === after ? 0 : before / (before - after);
  const x = ax + (bx - ax) * t - barrier.x;
  const y = ay + (by - ay) * t - barrier.y;
  return Math.abs(-x * barrier.dirY + y * barrier.dirX) < barrier.half + need;
}
