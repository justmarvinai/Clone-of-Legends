import { joinersOf } from '../content/lineup.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { profileOf } from './profiles/index.ts';

/** Fills all seats that are still free in both teams. */
export function fillTeams(world: World, seed = 1): Unit[] {
  const present = world.heroes.map(({ team, def, hero }) => ({
    team: team as 0 | 1,
    role: hero!.role,
    champion: def.id,
  }));
  return joinersOf(present, seed).map(({ team, role, champion }) =>
    world.join(champion, team, role, profileOf(champion).loadout(role)),
  );
}
