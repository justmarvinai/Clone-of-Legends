import { DT } from '../core/constants.ts';
import { hypot, segmentDistance } from '../core/math.ts';
import { canStrike, type Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { screenBetween } from './barriers.ts';

/** Something on the target may catch the shot, for example a stone sheep. */
function isCaught(world: World, shot: Projectile, target: Unit): boolean {
  for (const effect of target.effects) if (effect.def.onShot?.(world, target, shot, effect)) return true;
  return false;
}

export type HitHandler = (world: World, shot: Projectile, target: Unit) => void;
/** Returns true when the shot flies on through the target. */
export type PierceHandler = (world: World, shot: Projectile, target: Unit) => boolean;

/** A line shot has flown its whole way. Walls and hits that stop it do not count. */
export type EndHandler = (world: World, shot: Projectile) => void;

export interface Projectile {
  id: number;
  active: boolean;
  visual: string;
  source: Unit;
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  speed: number;
  radius: number;
  crit: boolean;
  /** Homing shots follow this unit, line shots have none. */
  target: Unit | null;
  remaining: number;
  /** Units already hit by a line shot. */
  hits: number[];
  onHit: HitHandler | null;
  onPierce: PierceHandler | null;
  onEnd: EndHandler | null;
}

function obtain(world: World, source: Unit, visual: string, speed: number): Projectile {
  let shot = world.projectiles.find((p) => !p.active);
  if (!shot) {
    shot = {
      id: 0,
      active: false,
      visual,
      source,
      x: 0,
      y: 0,
      dirX: 1,
      dirY: 0,
      speed,
      radius: 0,
      crit: false,
      target: null,
      remaining: 0,
      hits: [],
      onHit: null,
      onPierce: null,
      onEnd: null,
    };
    world.projectiles.push(shot);
  }
  shot.id = world.nextId();
  shot.active = true;
  shot.visual = visual;
  shot.source = source;
  shot.x = source.x;
  shot.y = source.y;
  shot.speed = speed;
  shot.radius = 0;
  shot.crit = false;
  shot.target = null;
  shot.hits.length = 0;
  shot.onHit = null;
  shot.onPierce = null;
  shot.onEnd = null;
  return shot;
}

export function launchHoming(
  world: World,
  source: Unit,
  target: Unit,
  speed: number,
  visual: string,
  onHit: HitHandler,
): Projectile {
  const shot = obtain(world, source, visual, speed);
  shot.target = target;
  shot.onHit = onHit;
  shot.remaining = 200;
  const length = hypot(target.x - shot.x, target.y - shot.y) || 1;
  shot.dirX = (target.x - shot.x) / length;
  shot.dirY = (target.y - shot.y) / length;
  return shot;
}

export interface LineShot {
  dirX: number;
  dirY: number;
  speed: number;
  range: number;
  radius: number;
  visual: string;
  onPierce: PierceHandler;
  onEnd?: EndHandler;
}

export function launchLine(world: World, source: Unit, line: LineShot): Projectile {
  const shot = obtain(world, source, line.visual, line.speed);
  shot.dirX = line.dirX;
  shot.dirY = line.dirY;
  shot.radius = line.radius;
  shot.remaining = line.range;
  shot.onPierce = line.onPierce;
  shot.onEnd = line.onEnd ?? null;
  return shot;
}

export function updateProjectiles(world: World): void {
  // Indexed loop on purpose: hits may launch further shots, which start moving next tick.
  const count = world.projectiles.length;
  for (let i = 0; i < count; i++) {
    const shot = world.projectiles[i];
    if (!shot.active) continue;
    if (shot.target) updateHoming(world, shot, shot.target);
    else updateLine(world, shot);
  }
}

function updateHoming(world: World, shot: Projectile, target: Unit): void {
  if (!target.alive) {
    shot.active = false;
    return;
  }
  const dx = target.x - shot.x;
  const dy = target.y - shot.y;
  const gap = hypot(dx, dy);
  const step = shot.speed * DT;
  if (gap <= step + target.def.radius * 0.5) {
    shot.active = false;
    shot.x = target.x;
    shot.y = target.y;
    if (!isCaught(world, shot, target)) shot.onHit?.(world, shot, target);
    return;
  }
  shot.dirX = dx / gap;
  shot.dirY = dy / gap;
  const fromX = shot.x;
  const fromY = shot.y;
  shot.x += shot.dirX * step;
  shot.y += shot.dirY * step;
  if (screenBetween(world, shot.source.team, fromX, fromY, shot.x, shot.y)) shot.active = false;
  shot.remaining -= step;
  if (shot.remaining <= 0) shot.active = false;
}

function updateLine(world: World, shot: Projectile): void {
  const step = Math.min(shot.speed * DT, shot.remaining);
  const fromX = shot.x;
  const fromY = shot.y;
  const toX = fromX + shot.dirX * step;
  const toY = fromY + shot.dirY * step;
  // Resolve hits in the order in which the shot reaches them.
  for (;;) {
    let next: Unit | null = null;
    let nextAlong = Infinity;
    for (const unit of world.units) {
      if (!canStrike(shot.source, unit) || shot.hits.includes(unit.id)) continue;
      const reach = shot.radius + unit.def.radius;
      if (segmentDistance(unit.x, unit.y, fromX, fromY, toX, toY) > reach) continue;
      const along = (unit.x - fromX) * shot.dirX + (unit.y - fromY) * shot.dirY;
      if (along < nextAlong) {
        nextAlong = along;
        next = unit;
      }
    }
    if (!next) break;
    shot.hits.push(next.id);
    shot.x = fromX + shot.dirX * Math.min(step, Math.max(0, nextAlong));
    shot.y = fromY + shot.dirY * Math.min(step, Math.max(0, nextAlong));
    if (isCaught(world, shot, next) || !shot.onPierce?.(world, shot, next)) {
      shot.active = false;
      return;
    }
  }
  shot.x = toX;
  shot.y = toY;
  shot.remaining -= step;
  if (screenBetween(world, shot.source.team, fromX, fromY, toX, toY)) {
    shot.active = false;
  } else if (shot.remaining <= 1e-6) {
    shot.active = false;
    shot.onEnd?.(world, shot);
  }
}
