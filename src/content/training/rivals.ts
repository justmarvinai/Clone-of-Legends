/**
 * Sparring partners for the lane section. They are not the real opponents, those come with M4,
 * but they play by the same rules: commands only, own vision only, no hidden numbers.
 */
import type { Slot } from '../../sim/core/constants.ts';
import type { UnitDef } from '../../sim/core/defs.ts';
import { distance } from '../../sim/core/math.ts';
import { abilityIn, type Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';
import { canSee } from '../../sim/systems/vision.ts';
import { brannoch } from '../champions/brannoch/index.ts';
import { juno } from '../champions/juno/index.ts';

const NOTICE = 11.5;
const RETREAT_BELOW = 0.28;
const RETURN_ABOVE = 0.85;

function closest(world: World, unit: Unit, reach: number, kind?: string): Unit | null {
  let best: Unit | null = null;
  let bestGap = reach;
  for (const other of world.units) {
    if (!other.alive || other.team === unit.team || other.def.kind === 'training') continue;
    if (kind && other.def.kind !== kind) continue;
    const gap = distance(unit.x, unit.y, other.x, other.y);
    if (gap < bestGap && canSee(world, unit.team, other)) {
      best = other;
      bestGap = gap;
    }
  }
  return best;
}

/** The furthest own minion, the place where a laner wants to be. */
function front(world: World, unit: Unit): number {
  const ahead = unit.team === 0 ? 1 : -1;
  let best = unit.spawn.x * ahead;
  for (const other of world.units) {
    if (other.alive && other.team === unit.team && other.def.kind === 'minion') {
      best = Math.max(best, other.x * ahead);
    }
  }
  return best * ahead;
}

type Plan = (world: World, unit: Unit, foe: Unit, gap: number, cast: Cast) => void;
type Cast = (slot: Slot, x: number, y: number) => boolean;

function rival(base: UnitDef, stay: number, plan: Plan): UnitDef {
  return {
    ...base,
    id: `${base.id}.rival`,
    look: base.id,
    think(world, unit) {
      const { memory, stats } = unit;
      const share = unit.health / stats.health;
      if (share < RETREAT_BELOW) memory.retreat = 1;
      if (memory.retreat) {
        const home = distance(unit.x, unit.y, unit.spawn.x, unit.spawn.y) < 2;
        if (home) unit.health = Math.min(stats.health, unit.health + stats.health * 0.015);
        else if (unit.order !== 'move') {
          world.issue(unit.id, { type: 'move', x: unit.spawn.x, y: unit.spawn.y });
        }
        if (share > RETURN_ABOVE) memory.retreat = 0;
        return;
      }
      const foe = closest(world, unit, NOTICE, 'champion');
      if (foe) {
        const cast: Cast = (slot, x, y) => {
          const ability = abilityIn(unit, slot);
          if (!ability || ability.rank === 0 || ability.readyAt > world.time || unit.cast) return false;
          // A human pause between two abilities.
          if (world.time < (memory.nextCast ?? 0)) return false;
          memory.nextCast = world.time + 0.7 + world.rng.next() * 1.1;
          world.issue(unit.id, { type: 'cast', slot, x, y });
          return true;
        };
        plan(world, unit, foe, distance(unit.x, unit.y, foe.x, foe.y), cast);
        return;
      }
      const back = unit.team === 0 ? -1 : 1;
      const goal = front(world, unit) + stay * back;
      const near = closest(world, unit, stats.range + 3);
      if (near && near.def.kind === 'minion') {
        if (unit.order !== 'attackMove') world.issue(unit.id, { type: 'attackMove', x: goal, y: 0 });
      } else if (Math.abs(unit.x - goal) > 1.5 || Math.abs(unit.y) > 4) {
        world.issue(unit.id, { type: 'move', x: goal, y: 0 });
      }
    },
  };
}

const junoRival = rival(juno, 4.5, (world, unit, foe, gap, cast) => {
  const awayX = (unit.x - foe.x) / (gap || 1);
  const awayY = (unit.y - foe.y) / (gap || 1);
  if (gap < 3.8 && cast('E', foe.x, foe.y)) return;
  if (unit.health < unit.stats.health * 0.7 && gap < 9 && cast('W', unit.x, unit.y)) return;
  if (gap > 5 && foe.health < foe.stats.health * 0.55 && cast('R', foe.x, foe.y)) return;
  if (gap < 10 && cast('Q', foe.x, foe.y)) return;
  if (gap < 4.5 && unit.attackReadyAt > world.time + 0.25) {
    world.issue(unit.id, { type: 'move', x: unit.x + awayX * 3, y: unit.y + awayY * 3 });
  } else if (unit.target !== foe.id) {
    world.issue(unit.id, { type: 'attack', target: foe.id });
  }
});

const brannochRival = rival(brannoch, 1.5, (world, unit, foe, gap, cast) => {
  const dirX = (foe.x - unit.x) / (gap || 1);
  const dirY = (foe.y - unit.y) / (gap || 1);
  if (unit.stance === 1) {
    // Lets go of the stored blows when somebody stands close, or just before the time runs out.
    if (gap < 4 && unit.memory.stored > 60)
      world.issue(unit.id, { type: 'cast', slot: 'W', x: foe.x, y: foe.y });
    return;
  }
  if (gap < 8.5 && foe.health < foe.stats.health * 0.85 && cast('R', foe.x, foe.y)) return;
  // The gate goes behind the enemy, then the shoulder pushes them against it.
  if (gap < 5 && cast('Q', foe.x + dirX * 1.4, foe.y + dirY * 1.4)) return;
  const gateWaits = (abilityIn(unit, 'Q')?.readyAt ?? 0) <= world.time;
  if (gap < 6.5 && !gateWaits && cast('E', foe.x, foe.y)) return;
  if (gap < 6 && world.time - unit.lastDamagedAt < 0.6 && cast('W', foe.x, foe.y)) return;
  if (unit.target !== foe.id) world.issue(unit.id, { type: 'attack', target: foe.id });
});

export const rivals: readonly UnitDef[] = [junoRival, brannochRival];
