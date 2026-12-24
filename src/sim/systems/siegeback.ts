import type { Match } from '../core/match.ts';
import { hypot } from '../core/math.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { monsterLevel, placeMonster } from './camps.ts';
import { creditFor, giveGold } from './economy.ts';

/** The beast of burden that changes sides when it is beaten. */
export function updateSiegeback(world: World, match: Match): void {
  const state = match.siegeback;
  if (state.unit || world.time < state.nextAt) return;
  // It never lies down where the Eclipse lands.
  state.hollow = match.eclipse.unit ? 1 - match.eclipse.hollow : world.rng.int(2);
  const { x, y } = world.map.match!.hollows[state.hollow];
  state.unit = placeMonster(world, match.rules.siegeback.unit, x, y, Math.PI / 2, monsterLevel(world));
  world.emit({ type: 'news', news: 'siegebackUp', team: 2, x, y });
}

export function siegebackFell(world: World, match: Match, unit: Unit, killer: Unit): void {
  const { rules } = match;
  match.siegeback.unit = null;
  match.siegeback.nextAt = world.time + rules.siegeback.respawn;
  const hero = creditFor(world, rules, unit, killer);
  if (!hero || hero.team === 2) return;
  for (const other of world.heroes)
    if (other.team === hero.team) giveGold(world, other, rules.siegeback.gold, unit);
  const def = rules.siegeback.ally[hero.team];
  const lane = laneToRam(world, match, hero.team, unit);
  // It gets up again a moment later, on the other side.
  world.later(1.5, () => {
    const friend = placeMonster(world, def, unit.x, unit.y, unit.facing, unit.level, hero.team as 0 | 1);
    friend.memory.lane = lane;
    friend.owner = hero.id;
  });
  world.emit({ type: 'news', news: 'siegebackDown', team: hero.team, x: unit.x, y: unit.y });
}

/** The closest lane in which the enemy still has a tower. */
function laneToRam(world: World, match: Match, team: 0 | 1, from: Unit): number {
  const lanes = world.map.lanes ?? [];
  let best = 1;
  let bestGap = Infinity;
  lanes.forEach((points, lane) => {
    const standing = match.structures.some(
      ({ team: owner, spawn, alive }) => owner !== team && spawn.lane === lane && alive,
    );
    let gap = standing ? 0 : 100;
    let closest = Infinity;
    for (let i = 0; i < points.length; i += 2) {
      closest = Math.min(closest, hypot(points[i] - from.x, points[i + 1] - from.y));
    }
    gap += closest;
    if (gap < bestGap) {
      bestGap = gap;
      best = lane;
    }
  });
  return best;
}
