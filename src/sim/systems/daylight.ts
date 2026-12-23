import { borderAt } from '../core/daylight.ts';
import { TIER } from '../core/mapdef.ts';
import type { Match } from '../core/match.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';

/** The border runs halfway between the foremost structures that still stand. */
export function moveDaylight(match: Match): void {
  for (const lane of [0, 1, 2] as const) {
    match.fronts[lane] = (foremost(match, 0, lane) + foremost(match, 1, lane)) / 2;
  }
}

function foremost(match: Match, team: 0 | 1, lane: number): number {
  let best: Unit | null = null;
  for (const unit of match.structures) {
    const { lane: own = -1, tier = 0 } = unit.spawn;
    if (unit.team !== team || (own !== lane && own !== -1)) continue;
    // A dark Beacon comes back, but until then the light has retreated behind it.
    if (!unit.alive) continue;
    if (!best || tier < (best.spawn.tier ?? TIER.daywell)) best = unit;
  }
  return best ? best.x : 0;
}

/** Whether a unit stands in the light of its own side. */
export function isOwnLight(world: World, unit: Unit): boolean {
  const { match } = world;
  if (!match || unit.team === 2) return false;
  if (match.teams[unit.team].eclipseUntil > world.time) return true;
  if (match.teams[unit.team === 0 ? 1 : 0].eclipseUntil > world.time) return false;
  const border = borderAt(match.fronts, unit.y);
  return unit.team === 0 ? unit.x < border : unit.x > border;
}
