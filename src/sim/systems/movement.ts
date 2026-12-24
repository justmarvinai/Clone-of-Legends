import { DT } from '../core/constants.ts';
import { distance, hypot, segmentDistance } from '../core/math.ts';
import { LARGEST } from '../core/neighbours.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { routeAroundBarriers } from './barriers.ts';
import { faceToward } from './combat.ts';
import { leap } from './motion.ts';
import { canMove, currentSpeed } from './status.ts';

/** How far ahead a unit looks for others in its way. */
const LOOK_AHEAD = 1.3;
const CHASE_REPATH = 0.2;
/** Units per second while jumping down a ledge. */
const DROP_SPEED = 13;
/** Detour angles in radians, tried from small to large. */
const DETOURS = [0.4, 0.8, 1.2, 1.6, 2.1];
/** Directions tried when a corner is in the way. */
const SLIDES = [0.5, -0.5, 1, -1, 1.45, -1.45];
const SIDE_MEMORY = 0.4;
/** Two who block each other in a narrow place push past each other after this many seconds, for so long. */
const PATIENCE = 0.6;
const SQUEEZE = 1.2;
/** Detours that lead nowhere for this many seconds count as blocked, too. Getting ahead means this share of the usual way. */
const WANDERING = 1.2;
const AHEAD = 0.35;
/** Largest correction per tick when units overlap. */
const MAX_SEPARATION = 0.06;

const near: Unit[] = [];
const around: Unit[] = [];

export function updateMovement(world: World, unit: Unit): void {
  unit.moving = false;
  if (unit.motion) {
    unit.stillTime = 0;
    unit.aheadAt = 0;
    return;
  }
  if (!unit.walking || !canMove(unit) || unit.def.anchored) {
    unit.stillTime += DT;
    unit.aheadAt = 0;
    return;
  }
  ensurePath(world, unit);
  const walked = followPath(world, unit);
  unit.moving = walked > 0;
  if (unit.moving) unit.blockedTime = 0;
  unit.stillTime = unit.moving ? 0 : unit.stillTime + DT;
  watchProgress(world, unit);
}

/** Between somebody and a wall every step can be a detour that the next one takes back. The path knows nothing about it. */
function watchProgress(world: World, unit: Unit): void {
  const { time } = world;
  const enough = currentSpeed(unit) * WANDERING * AHEAD;
  const isAhead = unit.aheadAt === 0 || distance(unit.x, unit.y, unit.aheadX, unit.aheadY) > enough;
  if (!isAhead && time - unit.aheadAt < WANDERING) return;
  if (!isAhead && unit.avoidUntil > time) unit.squeezeUntil = time + SQUEEZE;
  unit.aheadX = unit.x;
  unit.aheadY = unit.y;
  unit.aheadAt = time;
}

function ensurePath(world: World, unit: Unit): void {
  const { path } = unit;
  const chasing = unit.target !== 0;
  const expired = world.time >= unit.repathAt && (unit.repathAt === 0 || chasing);
  if (path.length > 0 && !expired) return;
  if (path.length === 0 && unit.repathAt > world.time) return;
  world.pathfinder.find(unit.x, unit.y, unit.goalX, unit.goalY, unit.def.radius, path);
  if (world.barriers.length > 0) routeAroundBarriers(world, unit, path);
  unit.pathStep = 0;
  unit.repathAt = world.time + CHASE_REPATH;
}

/** Walks one tick and returns the distance covered. */
function followPath(world: World, unit: Unit): number {
  const { path } = unit;
  let budget = currentSpeed(unit) * DT;
  let walked = 0;
  while (budget > 1e-6 && unit.pathStep * 2 < path.length) {
    const wayX = path[unit.pathStep * 2];
    const wayY = path[unit.pathStep * 2 + 1];
    const gap = distance(unit.x, unit.y, wayX, wayY);
    const last = unit.pathStep * 2 + 2 >= path.length;
    if (takenBySomeone(world, unit, wayX, wayY)) {
      if (last) {
        arrive(unit);
        return walked;
      }
      // Somebody stands right on a corner of the way: past them instead of around them for ever.
      if (unit.squeezeUntil <= world.time) unit.squeezeUntil = world.time + SQUEEZE;
    }
    if (gap <= budget) {
      unit.x = wayX;
      unit.y = wayY;
      budget -= gap;
      walked += gap;
      unit.pathStep++;
      if (last) arrive(unit);
      else if (dropsDown(world, unit)) return walked;
      continue;
    }
    const dirX = (wayX - unit.x) / gap;
    const dirY = (wayY - unit.y) / gap;
    const turn = findDetour(world, unit, dirX, dirY, Math.min(gap, LOOK_AHEAD));
    if (Number.isNaN(turn)) {
      waitInCrowd(world, unit, last ? gap : Infinity);
      return walked;
    }
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const stepX = dirX * cos - dirY * sin;
    const stepY = dirX * sin + dirY * cos;
    const nextX = unit.x + stepX * budget;
    const nextY = unit.y + stepY * budget;
    if (!unit.strafing || unit.attackHitsAt === 0) faceToward(unit, nextX, nextY);
    if (!world.grid.walkable(nextX, nextY, unit.def.radius)) {
      if (slideAlongWall(world, unit, stepX, stepY, budget)) return walked + budget;
      recoverFromWall(world, unit, budget);
      return walked;
    }
    unit.x = nextX;
    unit.y = nextY;
    // A detour can lose sight of the waypoint, then a new path is due.
    if (turn !== 0 && !world.grid.lineClear(unit.x, unit.y, wayX, wayY, unit.def.radius)) unit.repathAt = 0;
    unit.stuckTime = Math.cos(turn) > 0.2 ? 0 : unit.stuckTime + DT;
    return walked + budget;
  }
  return walked;
}

/** At the edge of a ledge the way goes on below. */
function dropsDown(world: World, unit: Unit): boolean {
  const { grid } = world;
  if (grid.drops.size === 0) return false;
  const drop = grid.drops.get(grid.rowOf(unit.y) * grid.cols + grid.colOf(unit.x));
  const { path, pathStep } = unit;
  // The next waypoint is the landing place, or the goal itself when it lies right there.
  if (!drop) return false;
  const next = grid.rowOf(path[pathStep * 2 + 1]) * grid.cols + grid.colOf(path[pathStep * 2]);
  if (next !== drop.cell) return false;
  leap(world, unit, drop.toX, drop.toY, drop.length / DROP_SPEED, 1.1);
  unit.repathAt = 0;
  return true;
}

function arrive(unit: Unit): void {
  unit.path.length = 0;
  unit.pathStep = 0;
  unit.walking = false;
  unit.repathAt = 0;
  if (unit.order === 'move' || unit.order === 'attackMove') unit.order = 'idle';
}

/** Fully surrounded: give up when the goal is almost reached, otherwise squeeze through after a moment. */
function waitInCrowd(world: World, unit: Unit, gap: number): void {
  unit.stuckTime += DT;
  unit.blockedTime += DT;
  if (gap < 2.5 && unit.stuckTime > 0.25) arrive(unit);
  else if (unit.blockedTime > PATIENCE) {
    unit.squeezeUntil = world.time + SQUEEZE;
    unit.blockedTime = 0;
  }
}

/** Others may have pushed the unit off its path. Then a corner is in the way that the path knew nothing about. */
function slideAlongWall(world: World, unit: Unit, dirX: number, dirY: number, step: number): boolean {
  for (const turn of SLIDES) {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const x = unit.x + (dirX * cos - dirY * sin) * step;
    const y = unit.y + (dirX * sin + dirY * cos) * step;
    if (!world.grid.walkable(x, y, unit.def.radius)) continue;
    unit.x = x;
    unit.y = y;
    unit.repathAt = 0;
    return true;
  }
  return false;
}

function recoverFromWall(world: World, unit: Unit, step: number): void {
  const spot = { x: unit.x, y: unit.y };
  unit.repathAt = 0;
  if (!world.grid.nearestWalkable(unit.x, unit.y, unit.def.radius, spot)) return;
  const gap = distance(unit.x, unit.y, spot.x, spot.y);
  if (gap === 0) return;
  const share = Math.min(1, step / gap);
  unit.x += (spot.x - unit.x) * share;
  unit.y += (spot.y - unit.y) * share;
}

/** Lanterns and lamps are never in anybody's way. */
const isThin = ({ def }: Unit) => def.kind === 'ward';

/** Minions step aside for the champions of their own side. Enemy minions stay in the way. */
function makesWay(minion: Unit, champion: Unit): boolean {
  return minion.def.kind === 'minion' && champion.def.kind === 'champion' && minion.team === champion.team;
}

/** Somebody stands on this point of the way and the unit already touches them: this is as close as it gets. */
function takenBySomeone(world: World, unit: Unit, x: number, y: number): boolean {
  if (distance(unit.x, unit.y, x, y) > (unit.def.radius + LARGEST) * 2) return false;
  for (const other of world.neighbours.near(x, y, unit.def.radius + LARGEST, around)) {
    if (other === unit || !other.alive || other.motion || other.moving || other.id === unit.target) continue;
    if (makesWay(other, unit) || isThin(other)) continue;
    const together = unit.def.radius + other.def.radius;
    if (distance(x, y, other.x, other.y) > together - 0.05) continue;
    if (distance(unit.x, unit.y, other.x, other.y) < together + 0.15) return true;
  }
  return false;
}

/** Angle to turn away from the wanted direction, NaN when every way is blocked. */
function findDetour(world: World, unit: Unit, dirX: number, dirY: number, ahead: number): number {
  if (unit.squeezeUntil > world.time) return 0;
  near.length = 0;
  const farthest = unit.def.radius + LARGEST + ahead;
  for (const other of world.neighbours.near(unit.x, unit.y, farthest, around)) {
    if (other === unit || other.motion || other.id === unit.target) continue;
    // Paths already lead around buildings. In a narrow gap beside one, looking again would find no way at all.
    if (makesWay(other, unit) || isThin(other) || other.def.kind === 'structure') continue;
    const reach = unit.def.radius + other.def.radius + ahead;
    const dx = other.x - unit.x;
    const dy = other.y - unit.y;
    if (dx * dx + dy * dy < reach * reach) near.push(other);
  }
  if (near.length === 0 || isFree(world, unit, dirX, dirY, 0, ahead)) return 0;
  // Once a side is chosen it is tried completely before the other one. Otherwise units dither left and right.
  const committed = unit.avoidUntil > world.time;
  const first = committed ? unit.avoidSide : roomierSide(unit, dirX, dirY);
  const order = committed ? [first, -first] : [0];
  for (const only of order) {
    let blockedAngle = 0;
    for (const angle of DETOURS) {
      for (const side of [first, -first]) {
        if (only !== 0 && side !== only) continue;
        if (!isFree(world, unit, dirX, dirY, angle * side, ahead)) continue;
        // Narrow down to the smallest free angle so that the walk hugs the obstacle smoothly.
        let blocked = blockedAngle;
        let free = angle;
        for (let i = 0; i < 3; i++) {
          const middle = (blocked + free) / 2;
          if (isFree(world, unit, dirX, dirY, middle * side, ahead)) free = middle;
          else blocked = middle;
        }
        unit.avoidSide = side;
        unit.avoidUntil = world.time + SIDE_MEMORY;
        return free * side;
      }
      blockedAngle = angle;
    }
  }
  return Number.NaN;
}

/** The side on which the closest blocking unit leaves more room. */
function roomierSide(unit: Unit, dirX: number, dirY: number): number {
  let side = 1;
  let closest = Infinity;
  for (const other of near) {
    const dx = other.x - unit.x;
    const dy = other.y - unit.y;
    const along = dx * dirX + dy * dirY;
    if (along <= 0 || along >= closest) continue;
    closest = along;
    side = dirX * dy - dirY * dx > 0 ? -1 : 1;
  }
  return side;
}

function isFree(world: World, unit: Unit, dirX: number, dirY: number, turn: number, ahead: number): boolean {
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const x = dirX * cos - dirY * sin;
  const y = dirX * sin + dirY * cos;
  const endX = unit.x + x * ahead;
  const endY = unit.y + y * ahead;
  if (turn !== 0 && !world.grid.lineClear(unit.x, unit.y, endX, endY, unit.def.radius)) return false;
  for (const other of near) {
    const together = unit.def.radius + other.def.radius - 0.02;
    if (segmentDistance(other.x, other.y, unit.x, unit.y, endX, endY) >= together) continue;
    const dx = other.x - unit.x;
    const dy = other.y - unit.y;
    // Already touching: any direction that leads away is fine.
    if (dx * dx + dy * dy < together * together && dx * x + dy * y <= 0) continue;
    return false;
  }
  return true;
}

/** Gently pushes overlapping units apart. Whoever walks gives way to whoever stands. */
export function separateUnits(world: World): void {
  world.neighbours.fill(world.units);
  for (const a of world.units) {
    if (!a.alive || a.motion || isThin(a)) continue;
    // Every pair once: the larger body looks for the smaller one, equal ones go by their number.
    for (const b of world.neighbours.near(a.x, a.y, a.def.radius * 2, around)) {
      if (b === a || b.motion || isThin(b) || b.def.radius > a.def.radius) continue;
      if (b.def.radius === a.def.radius && b.id < a.id) continue;
      const together = a.def.radius + b.def.radius;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      if (Math.abs(dx) >= together || Math.abs(dy) >= together) continue;
      let gap = hypot(dx, dy);
      if (gap >= together) continue;
      if (gap < 1e-4) {
        dx = 1;
        dy = 0;
        gap = 1;
      }
      const overlap = Math.min(MAX_SEPARATION, together - hypot(b.x - a.x, b.y - a.y));
      const shareA = shareOfWay(a, b);
      const shareB = b.def.anchored ? 0 : 1 - shareA;
      nudge(world, a, (-dx / gap) * overlap * shareA, (-dy / gap) * overlap * shareA);
      nudge(world, b, (dx / gap) * overlap * shareB, (dy / gap) * overlap * shareB);
    }
  }
}

/** How much of an overlap the first of two units has to clear, 0 to 1. */
function shareOfWay(a: Unit, b: Unit): number {
  if (a.def.anchored || makesWay(b, a)) return 0;
  if (b.def.anchored || makesWay(a, b)) return 1;
  if (a.moving === b.moving) return 0.5;
  return a.moving ? 1 : 0;
}

function nudge(world: World, unit: Unit, dx: number, dy: number): void {
  if (dx === 0 && dy === 0) return;
  if (!world.grid.walkable(unit.x + dx, unit.y + dy, unit.def.radius)) return;
  unit.x += dx;
  unit.y += dy;
}
