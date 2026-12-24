import { champions } from '../content/index.ts';
import { ROLES, type Role } from '../sim/core/hero.ts';
import { Rng } from '../sim/core/rng.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { profileOf } from './profiles/index.ts';

/** How gladly a champion plays a role. Those it never plays count least, but they are possible. */
function likes(champion: string, role: Role): number {
  const at = profileOf(champion).roles.indexOf(role);
  return at < 0 ? 0 : [4, 2.6, 2][at];
}

/** Attempts from another start, so that a lineup does not get stuck with something mediocre. */
const STARTS = 6;

/**
 * Seats champions in the free roles of both teams at once, nobody twice in the whole match. A bit of chance
 * keeps it fresh. Returns one champion per seat.
 */
export function draft(seats: readonly Role[], taken: readonly string[], rng: Rng): string[] {
  const pool = champions.map(({ id }) => id).filter((id) => !taken.includes(id));
  if (pool.length < seats.length) throw new Error('Not enough champions for a match');
  const taste = pool.map((id) => seats.map((role) => likes(id, role) + rng.range(0, 1.8)));
  let best: number[] = [];
  let bestScore = -Infinity;
  for (let start = 0; start < STARTS; start++) {
    // The first ones have a seat, the others wait. Swaps go on as long as one of them makes it better.
    const order = pool.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) swap(order, i, rng.int(i + 1));
    const worth = (seat: number) => (seat < seats.length ? taste[order[seat]][seat] : 0);
    let improved = true;
    while (improved) {
      improved = false;
      for (let a = 0; a < seats.length; a++) {
        for (let b = a + 1; b < order.length; b++) {
          const before = worth(a) + worth(b);
          swap(order, a, b);
          if (worth(a) + worth(b) > before + 1e-9) improved = true;
          else swap(order, a, b);
        }
      }
    }
    const score = seats.reduce((sum, _, seat) => sum + worth(seat), 0);
    if (score <= bestScore) continue;
    bestScore = score;
    best = order.slice(0, seats.length);
  }
  return best.map((i) => pool[i]);
}

function swap(list: number[], a: number, b: number): void {
  const kept = list[a];
  list[a] = list[b];
  list[b] = kept;
}

/** Fills all seats that are still free in both teams. The same seed gives the same people. */
export function fillTeams(world: World, seed = 1): Unit[] {
  const seats = ([0, 1] as const).flatMap((team) => {
    const mates = world.heroes.filter((unit) => unit.team === team);
    return ROLES.filter((role) => !mates.some(({ hero }) => hero!.role === role)).map((role) => ({
      team,
      role,
    }));
  });
  const rng = new Rng(Math.imul(seed * 2 + 0x51ed, 0xc2b2ae35) >>> 0);
  const lineup = draft(
    seats.map(({ role }) => role),
    world.heroes.map(({ def }) => def.id),
    rng,
  );
  return seats.map(({ team, role }, i) =>
    world.join(lineup[i], team, role, profileOf(lineup[i]).loadout(role)),
  );
}
