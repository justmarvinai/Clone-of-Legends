/** What minions do: walk down their lane and fight whatever comes near. */
import { distance } from '../../sim/core/math.ts';
import type { Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';
import { canSee } from '../../sim/systems/vision.ts';

/** How far a minion looks for enemies, and how much further it stays with one. */
const NOTICE = 7;
const STAY = 1.5;
/** At the end of the lane they look for the last buildings of the enemy. */
const NOTICE_AT_END = 26;
const WAYPOINT_REACHED = 2.5;
/** Minions help a champion of their side who was hit by a champion this short a time ago. */
const OUTRAGE = 1.2;
const HELP_FOR = 2.5;
/**
 * A wave spreads out: every friend who is already busy with a minion makes it look this much further away.
 * If all of them struck the same one, it would go from healthy to dead at once, and no champion could take the last hit.
 */
const TAKEN = 2.2;
/** Seconds over which the first blows of a wave are spread, for the same reason. */
const UNEVEN = 0.8;

function isTarget(world: World, unit: Unit, other: Unit): boolean {
  const { kind } = other.def;
  return (
    other.alive &&
    other.team !== unit.team &&
    other.team !== 2 &&
    !other.guarded &&
    kind !== 'training' &&
    kind !== 'ward' &&
    canSee(world, unit.team, other)
  );
}

function friendsOn(world: World, unit: Unit, target: Unit): number {
  let count = 0;
  for (const friend of world.units) {
    // What it has chosen counts, because the order only takes effect with the next step.
    if (friend.team === unit.team && friend !== unit && friend.alive && friend.memory.prey === target.id)
      count++;
  }
  return count;
}

function closestEnemy(world: World, unit: Unit, range: number, onlyBuildings: boolean): Unit | null {
  let best: Unit | null = null;
  let bestScore = Infinity;
  for (const other of world.units) {
    if (other.team === unit.team || (onlyBuildings && other.def.kind !== 'structure')) continue;
    const gap = distance(unit.x, unit.y, other.x, other.y) - other.def.radius;
    // Champions are the last choice, so that a lane does not turn into a chase.
    let score = gap + (other.def.kind === 'champion' ? 3 : 0);
    if (gap >= range || score >= bestScore || !isTarget(world, unit, other)) continue;
    if (other.def.kind === 'minion') score += friendsOn(world, unit, other) * TAKEN;
    if (score >= bestScore) continue;
    best = other;
    bestScore = score;
  }
  return best;
}

/** An enemy champion who just hit a champion of the own side nearby. */
function offender(world: World, unit: Unit): Unit | null {
  for (const ally of world.units) {
    if (ally.team !== unit.team || ally.def.kind !== 'champion' || !ally.alive) continue;
    if (world.time - ally.lastDamagedAt > OUTRAGE) continue;
    const attacker = world.unit(ally.lastDamagedBy);
    if (attacker?.def.kind !== 'champion' || !isTarget(world, unit, attacker)) continue;
    if (distance(unit.x, unit.y, attacker.x, attacker.y) < NOTICE) return attacker;
  }
  return null;
}

function attack(world: World, unit: Unit, target: Unit): void {
  unit.memory.prey = target.id;
  if (unit.target !== target.id || unit.order !== 'attack') {
    // Everybody has a rhythm of their own, so blows do not fall in the same moment.
    if (unit.order !== 'attack') {
      const start = world.time + ((unit.id * 0.618) % 1) * UNEVEN;
      unit.attackReadyAt = Math.max(unit.attackReadyAt, start);
    }
    world.issue(unit.id, { type: 'attack', target: target.id });
  }
}

function walkOn(world: World, unit: Unit): boolean {
  const lane = world.map.lanes?.[unit.memory.lane ?? 0];
  if (!lane) return true;
  const count = lane.length / 2;
  let step = unit.memory.waypoint ?? 1;
  const at = () => (unit.team === 0 ? step : count - 1 - step) * 2;
  while (step < count - 1 && distance(unit.x, unit.y, lane[at()], lane[at() + 1]) < WAYPOINT_REACHED) step++;
  const changed = step !== unit.memory.waypoint;
  unit.memory.waypoint = step;
  if (changed || unit.order !== 'move') {
    unit.memory.prey = 0;
    world.issue(unit.id, { type: 'move', x: lane[at()], y: lane[at() + 1] });
  }
  return step === count - 1 && distance(unit.x, unit.y, lane[at()], lane[at() + 1]) < 12;
}

export function march(world: World, unit: Unit): void {
  if ((unit.memory.helpUntil ?? 0) < world.time) {
    const attacker = offender(world, unit);
    if (attacker) {
      unit.memory.helpUntil = world.time + HELP_FOR;
      attack(world, unit, attacker);
      return;
    }
  }
  const current = unit.target ? world.unit(unit.target) : undefined;
  if (current && isTarget(world, unit, current)) {
    const helping = (unit.memory.helpUntil ?? 0) > world.time || current.def.kind !== 'champion';
    const gap = distance(unit.x, unit.y, current.x, current.y) - current.def.radius;
    if (helping && gap < NOTICE + STAY) return;
  }
  const enemy = closestEnemy(world, unit, NOTICE, false);
  if (enemy) {
    attack(world, unit, enemy);
    return;
  }
  if (!walkOn(world, unit)) return;
  const last = closestEnemy(world, unit, NOTICE_AT_END, true);
  if (last) attack(world, unit, last);
}

/** Siegeback on somebody's side: nothing but buildings interests it. */
export function ram(world: World, unit: Unit): void {
  const target = closestEnemy(world, unit, NOTICE, true);
  if (target) {
    attack(world, unit, target);
    return;
  }
  if (!walkOn(world, unit)) return;
  const last = closestEnemy(world, unit, NOTICE_AT_END, true);
  if (last) attack(world, unit, last);
}
