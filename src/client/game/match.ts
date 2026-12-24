import { create } from 'zustand';
import type { NewsKind, SimEvent } from '../../sim/core/events.ts';
import type { MatchView, MindsView } from '../../worker/protocol.ts';

/** Something that just happened, for the list at the edge of the screen and the lines in the middle. */
export type News =
  | {
      kind: 'takedown';
      victim: number;
      /** 0 when no champion gets the credit. */
      killer: number;
      helpers: number[];
      /** Takedowns of the killer in a row without falling. */
      run: number;
      /** Streak of the victim that just ended. */
      ended: number;
      first: boolean;
    }
  | { kind: 'fallen'; def: string; team: number; tier: number; lane: number; killer: number }
  | { kind: 'relit'; team: number; lane: number }
  | { kind: 'news'; news: NewsKind; team: number; detail?: string }
  | { kind: 'victory'; team: 0 | 1; surrender: boolean };

export type FeedEntry = News & { id: number; at: number };

export interface PingMark {
  id: number;
  at: number;
  /** Unit id of the champion who pinged. */
  from: number;
  ping: Extract<SimEvent, { type: 'ping' }>['ping'];
  x: number;
  y: number;
}

export interface MatchState {
  /** Unit id and side of the player. */
  player: number;
  team: 0 | 1;
  /** Latest report, null outside of a full match. */
  view: MatchView | null;
  /** What the bots think, only when the match was started with it. */
  minds: MindsView | null;
  /** Newest last. */
  feed: FeedEntry[];
  pings: PingMark[];
  shopOpen: boolean;
  scoreOpen: boolean;
}

const EMPTY: MatchState = {
  player: 0,
  team: 0,
  view: null,
  minds: null,
  feed: [],
  pings: [],
  shopOpen: false,
  scoreOpen: false,
};

export const useMatch = create<MatchState>(() => EMPTY);

const KEEP = 24;
let lastId = 0;

export function resetMatch(player: number, team: 0 | 1): void {
  useMatch.setState({ ...EMPTY, player, team });
}

/** After the end the numbers stand still, although the last blows are still being struck. */
export function receive(view: MatchView): void {
  if ((useMatch.getState().view?.winner ?? -1) < 0) useMatch.setState({ view });
}

function newsOf(event: SimEvent): News | null {
  switch (event.type) {
    case 'takedown': {
      const { victim, killer, helpers, run, ended, first } = event;
      return { kind: 'takedown', victim, killer, helpers, run, ended, first };
    }
    case 'fallen': {
      const { def, team, tier, lane, killer } = event;
      return { kind: 'fallen', def, team, tier, lane, killer };
    }
    case 'relit':
      return { kind: 'relit', team: event.team, lane: event.lane };
    case 'news':
      return { kind: 'news', news: event.news, team: event.team, detail: event.detail };
    case 'victory':
      return { kind: 'victory', team: event.team, surrender: event.surrender };
    default:
      return null;
  }
}

/** Remembers what the interface shows about an event. `at` is the time of the match. */
export function follow(event: SimEvent, at: number): void {
  if (event.type === 'ping') {
    const { unit, ping, x, y } = event;
    const mark: PingMark = { id: ++lastId, at, from: unit, ping, x, y };
    useMatch.setState(({ pings }) => ({ pings: [...pings.filter((old) => at - old.at < 6), mark] }));
    return;
  }
  const news = newsOf(event);
  if (!news) return;
  const entry = { ...news, id: ++lastId, at };
  useMatch.setState(({ feed }) => ({ feed: [...feed.slice(-KEEP), entry] }));
}
