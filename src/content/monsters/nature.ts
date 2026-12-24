/** How the wild behaves: it rests until somebody disturbs it, fights near its home and lets go of those who run. */
import type { EffectDef } from '../../sim/core/effects.ts';
import { distance } from '../../sim/core/math.ts';
import type { Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';
import { canSee } from '../../sim/systems/vision.ts';

/** Monsters that rest this close to each other wake up together. */
const FAMILY = 7;
/** Seconds between two changes of mind about whom to attack. */
const STUBBORN = 2;
/** Seconds without a foe in reach before it walks home. */
const PATIENCE = 1.2;
/** Share of its health it gets back per second on the way home. */
const RECOVER = 0.25;
const HOME = 0.7;

function rouse(world: World, unit: Unit, foe: Unit): void {
  const { memory } = unit;
  if (memory.returning) return;
  memory.awake = 1;
  memory.calmAt = world.time + PATIENCE;
  if (!memory.foe || world.time - (memory.foeAt ?? -1e9) > STUBBORN) {
    memory.foe = foe.id;
    memory.foeAt = world.time;
  }
}

/** Every monster has this. Whoever hurts one of a camp has all of them to deal with. */
export const nature: EffectDef = {
  id: 'monster.nature',
  values: {},
  afterDamageTaken(world, unit, { source }) {
    if (unit.team !== 2 || source === unit) return;
    rouse(world, unit, source);
    for (const other of world.units) {
      if (other === unit || other.team !== 2 || !other.alive || other.memory.homeX === undefined) continue;
      if (distance(unit.memory.homeX, unit.memory.homeY, other.memory.homeX, other.memory.homeY) > FAMILY)
        continue;
      rouse(world, other, source);
    }
  },
};

/** The foe it fights right now: the one who annoyed it, or the closest champion when that one is gone. */
export function findFoe(world: World, unit: Unit, leash: number): Unit | null {
  const { memory } = unit;
  const inReach = (other: Unit | undefined): other is Unit =>
    other?.alive === true &&
    other.team !== unit.team &&
    distance(other.x, other.y, memory.homeX, memory.homeY) <= leash + unit.stats.range + 2 &&
    canSee(world, unit.team, other);
  const wanted = world.unit(memory.foe ?? 0);
  if (inReach(wanted)) return wanted;
  let best: Unit | null = null;
  let closest = Infinity;
  for (const other of world.units) {
    if (other.def.kind !== 'champion' || !inReach(other)) continue;
    const gap = distance(other.x, other.y, unit.x, unit.y);
    if (gap < closest) {
      closest = gap;
      best = other;
    }
  }
  memory.foe = best?.id ?? 0;
  memory.foeAt = world.time;
  return best;
}

export function goHome(world: World, unit: Unit): void {
  const { memory } = unit;
  memory.returning = 1;
  memory.awake = 0;
  memory.foe = 0;
  unit.statuses.length = 0;
  world.issue(unit.id, { type: 'move', x: memory.homeX, y: memory.homeY });
}

/** Returns true while the monster is on its way home. */
export function walksHome(world: World, unit: Unit, facing: number): boolean {
  const { memory } = unit;
  if (!memory.returning) return false;
  const step = (world.time - (memory.stepAt ?? world.time)) * RECOVER;
  memory.stepAt = world.time;
  unit.health = Math.min(unit.stats.health, unit.health + unit.stats.health * step);
  if (distance(unit.x, unit.y, memory.homeX, memory.homeY) > HOME) {
    if (unit.order !== 'move') world.issue(unit.id, { type: 'move', x: memory.homeX, y: memory.homeY });
    return true;
  }
  memory.returning = 0;
  memory.stepAt = 0;
  world.issue(unit.id, { type: 'stop' });
  unit.facing = facing;
  unit.health = unit.stats.health;
  return false;
}

/** Fights whoever disturbs the camp. `act` may use an ability instead of an attack and returns true then. */
export function defend(
  world: World,
  unit: Unit,
  leash: number,
  act?: (world: World, unit: Unit, foe: Unit) => boolean,
): void {
  const { memory } = unit;
  if (memory.homeX === undefined) {
    memory.homeX = unit.x;
    memory.homeY = unit.y;
  }
  if (walksHome(world, unit, unit.spawn.facing ?? 0) || !memory.awake) return;
  const foe = findFoe(world, unit, leash);
  const strayed = distance(unit.x, unit.y, memory.homeX, memory.homeY) > leash;
  if (foe && !strayed) memory.calmAt = world.time + PATIENCE;
  if (!foe || strayed) {
    if (world.time >= memory.calmAt) {
      memory.stepAt = world.time;
      goHome(world, unit);
    }
    if (!foe) return;
  }
  if (unit.cast || act?.(world, unit, foe)) return;
  if (unit.target !== foe.id || unit.order !== 'attack')
    world.issue(unit.id, { type: 'attack', target: foe.id });
}

const DEFAULT_LEASH = 9;

/** Decision hook of all monsters in camps. */
export function campThink(world: World, unit: Unit): void {
  defend(world, unit, world.match?.rules.leash ?? DEFAULT_LEASH);
}
