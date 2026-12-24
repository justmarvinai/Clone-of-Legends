import { ROLES, type Role } from '../sim/core/hero.ts';
import { Rng } from '../sim/core/rng.ts';
import { presetOf } from './champions/presets.ts';
import { champions } from './index.ts';

/** How gladly a champion plays a role. Those it never plays count least, but they are possible. */
function likes(champion: string, role: Role): number {
  const at = presetOf(champion).roles.indexOf(role);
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

/** A champion on its place in the match. */
export interface Place {
  team: 0 | 1;
  role: Role;
  champion: string;
}

/**
 * Everybody who takes the places that are still free in both teams. The same seed gives the same people, so the
 * picture knows whose models it needs before the match has begun.
 */
export function joinersOf(present: readonly Place[], seed: number): Place[] {
  const seats = ([0, 1] as const).flatMap((team) =>
    ROLES.filter((role) => !present.some((place) => place.team === team && place.role === role)).map(
      (role) => ({ team, role }),
    ),
  );
  const lineup = draft(
    seats.map(({ role }) => role),
    present.map(({ champion }) => champion),
    new Rng(Math.imul(seed * 2 + 0x51ed, 0xc2b2ae35) >>> 0),
  );
  return seats.map((seat, i) => ({ ...seat, champion: lineup[i] }));
}
