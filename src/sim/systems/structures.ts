import { TIER } from '../core/mapdef.ts';
import type { Match } from '../core/match.ts';
import { hypot } from '../core/math.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { moveDaylight } from './daylight.ts';
import { creditFor, giveExperience, giveGold } from './economy.ts';

/** Number of a lane for structures that belong to none. */
const NO_LANE = -1;

/** A structure can only be hurt when everything in front of it has fallen. */
export function updateGuards(match: Match): void {
  for (const unit of match.structures) unit.guarded = isGuarded(match, unit);
}

function isGuarded(match: Match, unit: Unit): boolean {
  const { lane = NO_LANE, tier = 0 } = unit.spawn;
  const own = match.structures.filter(({ team }) => team === unit.team);
  if (tier === TIER.daywell) return own.some(({ spawn, alive }) => spawn.tier === TIER.core && alive);
  // The core opens as soon as one Beacon is dark, and closes again when all of them burn.
  if (tier === TIER.core) return own.every(({ spawn, alive }) => spawn.tier !== TIER.beacon || alive);
  return own.some(({ spawn, alive }) => spawn.lane === lane && (spawn.tier ?? 0) < tier && alive);
}

/** Cracks pay whoever attacks, long before the tower falls. */
export function updateStructures(world: World, match: Match): void {
  const { cracks, crackGold, localRange } = match.rules.structures;
  for (const unit of match.structures) {
    if (!unit.alive || (unit.spawn.tier ?? 0) > TIER.gate) continue;
    const stage = unit.memory.cracks ?? 0;
    if (stage >= cracks.length || unit.health > unit.stats.health * cracks[stage]) continue;
    unit.memory.cracks = stage + 1;
    world.emit({ type: 'crack', unit: unit.id, stage: stage + 1 });
    for (const hero of nearbyEnemies(world, unit, localRange)) giveGold(world, hero, crackGold, unit);
  }
}

function nearbyEnemies(world: World, unit: Unit, range: number): Unit[] {
  return world.heroes.filter(
    (hero) => hero.team !== unit.team && hero.alive && hypot(hero.x - unit.x, hero.y - unit.y) <= range,
  );
}

export function fall(world: World, match: Match, unit: Unit, killer: Unit): void {
  const { rules } = match;
  const { towerGold, beaconGold, localRange, towerXp } = rules.structures;
  const { lane = NO_LANE, tier = 0 } = unit.spawn;
  const winners = unit.team === 0 ? 1 : 0;
  const local = nearbyEnemies(world, unit, localRange);
  const credit = creditFor(world, rules, unit, killer) ?? local[0] ?? null;
  const isTower = tier <= TIER.gate || tier === TIER.core;
  if (isTower) match.teams[winners].towers++;
  for (const hero of world.heroes) {
    if (hero.team !== winners) continue;
    if (isTower) giveGold(world, hero, towerGold.team, unit);
    else if (tier === TIER.beacon) giveGold(world, hero, beaconGold, unit);
  }
  if (isTower && local.length > 0) {
    for (const hero of local) {
      giveGold(world, hero, towerGold.local / local.length, unit);
      giveExperience(world, rules, hero, towerXp / local.length);
    }
  }
  const { team } = unit;
  world.emit({ type: 'fallen', unit: unit.id, def: unit.def.id, team, lane, tier, killer: credit?.id ?? 0 });
  updateGuards(match);
  moveDaylight(match);
  if (tier === TIER.daywell) world.finish(winners, false);
}

/** A Beacon burns again. */
export function relight(world: World, match: Match, unit: Unit): void {
  updateGuards(match);
  moveDaylight(match);
  world.emit({ type: 'relit', unit: unit.id, team: unit.team, lane: unit.spawn.lane ?? NO_LANE });
}

/** Whether the Beacon of a team is dark in a lane. Then the other side sends stronger minions. */
export function isDark(match: Match, team: number, lane: number): boolean {
  return match.structures.some(
    ({ team: owner, spawn, alive }) =>
      owner === team && spawn.tier === TIER.beacon && spawn.lane === lane && !alive,
  );
}
