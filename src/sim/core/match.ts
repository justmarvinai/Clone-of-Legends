import type { CampSpot } from './mapdef.ts';
import type { MatchRules } from './rules.ts';
import type { Unit } from './unit.ts';

export interface TeamState {
  kills: number;
  towers: number;
  /** Ids in the order in which they were won. Twice the same is the stronger form. */
  sigils: string[];
  choice: { options: string[]; until: number } | null;
  eclipseUntil: number;
}

export interface CampState {
  spot: CampSpot;
  /** Living monsters. */
  units: Unit[];
  /** Time of the next arrival while the camp is empty. */
  respawnAt: number;
  /** What each team last knew: whether the camp was there. */
  known: [boolean, boolean];
  /** Team that cleared it last, -1 for nobody. */
  clearedBy: number;
}

export interface Match {
  readonly rules: MatchRules;
  teams: [TeamState, TeamState];
  firstTakedown: boolean;
  winner: -1 | 0 | 1;
  endedAt: number;
  structures: Unit[];
  /** How far the daylight reaches in each lane, from north to south. */
  fronts: [number, number, number];
  camps: CampState[];
  siegeback: { unit: Unit | null; nextAt: number; hollow: number };
  colossus: { unit: Unit | null; nextAt: number };
  eclipse: { unit: Unit | null; nextAt: number; hollow: number; announced: boolean };
  /** `holder` stands on it right now, `owner` has the view until the time is over. */
  posts: { holder: -1 | 0 | 1; owner: -1 | 0 | 1; since: number; until: number }[];
}

export function createMatch(rules: MatchRules, camps: readonly CampSpot[], watchposts: number): Match {
  const team = (): TeamState => ({ kills: 0, towers: 0, sigils: [], choice: null, eclipseUntil: 0 });
  return {
    rules,
    teams: [team(), team()],
    firstTakedown: false,
    winner: -1,
    endedAt: 0,
    structures: [],
    fronts: [0, 0, 0],
    camps: camps.map((spot) => ({
      spot,
      units: [],
      respawnAt: rules.campsFrom,
      known: [false, false],
      clearedBy: -1,
    })),
    siegeback: { unit: null, nextAt: rules.siegeback.first, hollow: 0 },
    colossus: { unit: null, nextAt: rules.colossus.first },
    eclipse: { unit: null, nextAt: rules.eclipse.first, hollow: 0, announced: false },
    posts: Array.from({ length: watchposts }, () => ({
      holder: -1 as const,
      owner: -1 as const,
      since: 0,
      until: 0,
    })),
  };
}
