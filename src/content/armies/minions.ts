/** The puppets that march down the lanes. */
import { type AttackDef, emptyStats, type Stats, type UnitDef } from '../../sim/core/defs.ts';
import { distance } from '../../sim/core/math.ts';
import type { Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';
import { canSee } from '../../sim/systems/vision.ts';

/** How far a minion looks for enemies, and how long it stays with one. */
const NOTICE = 7;
const WAYPOINT_REACHED = 2.5;

function closestEnemy(world: World, unit: Unit): Unit | null {
  let best: Unit | null = null;
  let bestGap = NOTICE;
  for (const other of world.units) {
    if (!other.alive || other.team === unit.team || other.def.kind === 'training') continue;
    if (!canSee(world, unit.team, other)) continue;
    const gap = distance(unit.x, unit.y, other.x, other.y) - other.def.radius;
    if (gap < bestGap) {
      best = other;
      bestGap = gap;
    }
  }
  return best;
}

/** Walks from waypoint to waypoint and fights whatever comes near. */
function march(world: World, unit: Unit): void {
  const current = unit.target ? world.unit(unit.target) : undefined;
  if (current?.alive && distance(unit.x, unit.y, current.x, current.y) < NOTICE + 1.5) return;
  const enemy = closestEnemy(world, unit);
  if (enemy) {
    world.issue(unit.id, { type: 'attack', target: enemy.id });
    return;
  }
  const { lane } = world.map;
  if (!lane) return;
  const count = lane.length / 2;
  let step = unit.memory.waypoint ?? 1;
  const at = () => (unit.team === 0 ? step : count - 1 - step) * 2;
  while (step < count - 1 && distance(unit.x, unit.y, lane[at()], lane[at() + 1]) < WAYPOINT_REACHED) step++;
  const changed = step !== unit.memory.waypoint;
  unit.memory.waypoint = step;
  if (changed || unit.order !== 'move') {
    world.issue(unit.id, { type: 'move', x: lane[at()], y: lane[at() + 1] });
  }
}

function minion(
  id: string,
  look: string,
  values: Partial<Stats>,
  height: number,
  attack: AttackDef,
): UnitDef {
  return {
    id,
    look,
    kind: 'minion',
    radius: 0.48,
    height,
    base: { ...emptyStats(), moveSpeed: 4.1, ...values },
    growth: {},
    attack,
    abilities: {},
    think: march,
  };
}

const MELEE = { health: 470, attack: 13, attackSpeed: 1.1, range: 0.5 };
const RANGED = { health: 300, attack: 22, attackSpeed: 0.7, range: 5.2 };
const mallet: AttackDef = { windup: 0.4, projectileSpeed: 0, visual: 'minion.mallet' };
const seed = (side: string): AttackDef => ({
  windup: 0.42,
  projectileSpeed: 14,
  visual: `minion.seed.${side}`,
});

export const minions: readonly UnitDef[] = ['dawn', 'dusk'].flatMap((side) => [
  minion(`shieldhand.${side}`, `shieldhand_${side}`, MELEE, 1.6, mallet),
  minion(`slinger.${side}`, `slinger_${side}`, RANGED, 1.7, seed(side)),
]);
