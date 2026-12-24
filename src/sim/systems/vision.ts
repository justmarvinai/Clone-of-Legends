import type { TeamId } from '../core/constants.ts';
import { hypot } from '../core/math.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { insideZone, type Zone } from './zones.ts';

/** Ticks between two looks around of a team. Ten times per second is faster than anybody notices. */
const LOOK_EVERY = 6;
/** Minions within a square of this size share their eyes. */
const SHOULDER = 2.5;
const crowd = new Set<number>();
/** Hidden things stay visible for a moment after they appear. */
const HIDE_AFTER = 1;

/** A place somebody can look at without standing there. */
export interface Flare {
  team: 0 | 1;
  x: number;
  y: number;
  radius: number;
  until: number;
}

/** Whether a team currently sees a unit. Concealing zones only reveal units to enemies who are inside too. */
export function canSee(world: World, team: TeamId, unit: Unit): boolean {
  if (unit.team === team || team === 2) return true;
  if (isHidden(world, unit) && !unit.seen[team]) return false;
  if (world.map.fog && !unit.seen[team]) return false;
  for (const zone of world.zones) {
    if (!zone.hides && zone.shade === 0) continue;
    if (insideZone(zone, unit) && isConcealed(world, team, zone, unit)) return false;
  }
  return true;
}

/** Whether smoke or darkness keeps a unit inside of it from being seen. */
function isConcealed(world: World, team: TeamId, zone: Zone, unit: Unit): boolean {
  if (!zone.hides && zone.source.team !== unit.team) return false;
  if (!zone.hides && team !== 2 && unit.revealedUntil[team] > world.time) return false;
  for (const other of world.units) {
    if (other.team !== team || !other.alive) continue;
    if (zone.hides) {
      if (insideZone(zone, other)) return false;
      // Lanterns are no help in the dark.
    } else if (other.def.kind !== 'ward' && hypot(other.x - unit.x, other.y - unit.y) <= zone.shade) {
      return false;
    }
  }
  return true;
}

function isHidden(world: World, unit: Unit): boolean {
  return (
    unit.stealthUntil > world.time || (unit.def.hidden === true && world.time - unit.bornAt > HIDE_AFTER)
  );
}

/** Shows a unit to a team for a while, even in fog, brush or stealth. */
export function reveal(world: World, unit: Unit, team: 0 | 1, seconds: number): void {
  if (unit.team === team) return;
  unit.revealedUntil[team] = Math.max(unit.revealedUntil[team], world.time + seconds);
  unit.seen[team] = true;
}

/** A team sees what lies open near its own units. Structures stay known. */
export function updateVision(world: World): void {
  for (const team of [0, 1] as const) {
    if ((world.tick + team * (LOOK_EVERY / 2)) % LOOK_EVERY !== 0) continue;
    const { sight } = world;
    if (sight) lookAround(world, team);
    for (const unit of world.units) {
      if (unit.team === team) continue;
      unit.seen[team] = isSeen(world, team, unit);
    }
  }
}

function lookAround(world: World, team: 0 | 1): void {
  const sight = world.sight!;
  sight.clear(team);
  crowd.clear();
  for (const unit of world.units) {
    if (unit.team !== team || !unit.alive || unit.stats.sight <= 0 || isSnuffed(world, unit)) continue;
    if (unit.def.kind === 'minion') {
      // Minions that walk shoulder to shoulder see the same things.
      const place = Math.round(unit.x / SHOULDER) * 4096 + Math.round(unit.y / SHOULDER);
      if (crowd.has(place)) continue;
      crowd.add(place);
    }
    sight.look(team, unit.x, unit.y, unit.stats.sight);
  }
  const { flares } = world;
  for (let i = flares.length - 1; i >= 0; i--) {
    const flare = flares[i];
    if (flare.until <= world.time) flares.splice(i, 1);
    else if (flare.team === team) sight.look(team, flare.x, flare.y, flare.radius);
  }
}

function isSeen(world: World, team: 0 | 1, unit: Unit): boolean {
  if (unit.def.kind === 'structure' || unit.revealedUntil[team] > world.time) return true;
  if (isHidden(world, unit) && !isDetected(world, team, unit)) return false;
  const { sight } = world;
  if (!sight) return true;
  if (sight.sees(team, unit.x, unit.y)) return true;
  if (unit.brush !== 0) return false;
  // Large bodies stick out behind corners.
  const edge = unit.def.radius * 0.8;
  return (
    sight.sees(team, unit.x + edge, unit.y) ||
    sight.sees(team, unit.x - edge, unit.y) ||
    sight.sees(team, unit.x, unit.y + edge) ||
    sight.sees(team, unit.x, unit.y - edge)
  );
}

function isDetected(world: World, team: 0 | 1, unit: Unit): boolean {
  for (const other of world.units) {
    const reach = other.def.detects;
    if (!reach || other.team !== team || !other.alive) continue;
    if (hypot(other.x - unit.x, other.y - unit.y) <= reach) return true;
  }
  return false;
}

/** A Lantern next to an enemy Snuffer gives no light. */
export function isSnuffed(world: World, unit: Unit): boolean {
  if (unit.def.kind !== 'ward' || unit.def.detects) return false;
  return unit.team !== 2 && isDetected(world, unit.team === 0 ? 1 : 0, unit);
}
