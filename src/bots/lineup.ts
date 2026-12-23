import { ROLES, type Role } from '../sim/core/hero.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { profileOf } from './profiles/index.ts';

/** Who plays what until there are enough champions for everybody. */
const DEFAULT: Record<Role, string> = {
  high: 'brannoch',
  wild: 'brannoch',
  mid: 'juno',
  low: 'juno',
  support: 'brannoch',
};

/** Fills all seats of a team that are still free. */
export function fillTeam(world: World, team: 0 | 1): Unit[] {
  const taken = world.heroes.filter((unit) => unit.team === team).map(({ hero }) => hero!.role);
  return ROLES.filter((role) => !taken.includes(role)).map((role) => {
    const champion = DEFAULT[role];
    return world.join(champion, team, role, profileOf(champion).loadout(role));
  });
}
