import { ROLES, type Role } from '../sim/core/hero.ts';
import { Rng } from '../sim/core/rng.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { profileOf, profiles } from './profiles/index.ts';

/** How gladly a champion plays a role. Those it never plays count least, but they are possible. */
function likes(champion: string, role: Role): number {
  const at = profileOf(champion).roles.indexOf(role);
  return at < 0 ? 0 : [4, 2.6, 2][at];
}

/** The best way to seat champions in the free roles, nobody twice. A bit of chance keeps it fresh. */
export function pickLineup(roles: readonly Role[], taken: readonly string[], rng: Rng): Map<Role, string> {
  const pool = profiles.map(({ champion }) => champion).filter((id) => !taken.includes(id));
  const taste = new Map<string, number>();
  for (const id of pool) for (const role of roles) taste.set(id + role, likes(id, role) + rng.range(0, 1.8));
  let best: string[] = [];
  let bestScore = -Infinity;
  const seat = (picked: string[], score: number) => {
    if (picked.length === roles.length) {
      if (score <= bestScore) return;
      bestScore = score;
      best = picked;
      return;
    }
    for (const id of pool) {
      if (picked.includes(id)) continue;
      seat([...picked, id], score + taste.get(id + roles[picked.length])!);
    }
  };
  seat([], 0);
  return new Map(roles.map((role, i) => [role, best[i]]));
}

/** Fills all seats of a team that are still free. The same seed gives the same people. */
export function fillTeam(world: World, team: 0 | 1, seed = 1): Unit[] {
  const mates = world.heroes.filter((unit) => unit.team === team);
  const free = ROLES.filter((role) => !mates.some(({ hero }) => hero!.role === role));
  const rng = new Rng(Math.imul(seed * 2 + team + 0x51ed, 0xc2b2ae35) >>> 0);
  const lineup = pickLineup(
    free,
    mates.map(({ def }) => def.id),
    rng,
  );
  return free.map((role) => {
    const champion = lineup.get(role)!;
    return world.join(champion, team, role, profileOf(champion).loadout(role));
  });
}
