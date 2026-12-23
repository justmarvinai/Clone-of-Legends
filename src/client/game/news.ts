import type { HeroView, MatchView } from '../../worker/protocol.ts';
import { text } from '../ui/text.ts';
import type { FeedEntry, News } from './match.ts';

export type Tone = 'good' | 'bad' | 'plain';

export interface Headline {
  text: string;
  tone: Tone;
  /** Bigger news push smaller ones aside. */
  weight: 1 | 2 | 3;
}

/** Name of a champion. While several of the same kind play, the role tells them apart. */
export function nameOf(hero: HeroView, heroes: readonly HeroView[]): string {
  const { name } = text.champions[hero.def];
  const twins = heroes.filter(({ def }) => def === hero.def).length > 1;
  return twins ? `${name} (${text.roles[hero.role].short})` : name;
}

const fill = (line: string, words: Record<string, string>) =>
  line.replace(/\{(\w+)\}/g, (_, name: string) => words[name] ?? '');

/** What the line in the middle of the screen says about something, null when the list at the edge is enough. */
export function headline(entry: News, { heroes }: MatchView, player: number, team: 0 | 1): Headline | null {
  const t = text.news;
  switch (entry.kind) {
    case 'takedown':
      return takedown(entry, heroes, player, team);
    case 'fallen': {
      if (entry.def.startsWith('daywell')) return null;
      const side = entry.team === team ? 'own' : 'enemy';
      const lines = entry.def.startsWith('beacon') ? t.beacon : t.tower;
      return { text: lines[side], tone: side === 'own' ? 'bad' : 'good', weight: 2 };
    }
    case 'relit': {
      const own = entry.team === team;
      return { text: own ? t.relit.own : t.relit.enemy, tone: own ? 'good' : 'bad', weight: 1 };
    }
    case 'news': {
      const line = t[entry.news];
      if (typeof line === 'string') return { text: line, tone: 'plain', weight: 2 };
      const sigil = text.effects[`sigil.${entry.detail}`]?.name ?? '';
      const tone = entry.team === team ? 'good' : 'bad';
      return { text: fill(line[entry.team] ?? '', { sigil }), tone, weight: 3 };
    }
    case 'victory':
      return null;
  }
}

function takedown(
  { killer, victim, run, ended, first }: Extract<News, { kind: 'takedown' }>,
  heroes: readonly HeroView[],
  player: number,
  team: 0 | 1,
): Headline | null {
  const t = text.news;
  const fallen = heroes.find(({ id }) => id === victim);
  const winner = heroes.find(({ id }) => id === killer);
  if (!fallen) return null;
  const tone = fallen.team === team ? 'bad' : 'good';
  const words = { killer: winner ? nameOf(winner, heroes) : '', victim: nameOf(fallen, heroes) };
  if (!winner) return victim === player ? null : { text: fill(t.alone, words), tone, weight: 1 };
  if (first) return { text: fill(t.first, words), tone, weight: 3 };
  if (ended >= 3) return { text: fill(t.ended, words), tone, weight: 2 };
  if (run >= 3) {
    return { text: fill(t.runs[Math.min(t.runs.length, run - 2) - 1], words), tone, weight: 2 };
  }
  // Everything else is in the list, except for what the player did.
  if (killer === player) return { text: fill(t.yours, words), tone, weight: 2 };
  return null;
}

/** Entries for the list at the edge of the screen: who fell, and which structures. */
export function listed(feed: readonly FeedEntry[], now: number, seconds: number, most: number): FeedEntry[] {
  return feed
    .filter(({ kind, at }) => (kind === 'takedown' || kind === 'fallen') && now - at < seconds)
    .slice(-most);
}

/** What to show in the middle right now: the most important of the recent news, the newest among equals. */
export function current(
  feed: readonly FeedEntry[],
  view: MatchView,
  player: number,
  team: 0 | 1,
  seconds: number,
): (Headline & { id: number }) | null {
  let best: (Headline & { id: number }) | null = null;
  for (const entry of feed) {
    if (view.time - entry.at >= seconds) continue;
    const next = headline(entry, view, player, team);
    if (next && (!best || next.weight >= best.weight)) best = { ...next, id: entry.id };
  }
  return best;
}

/** Every Sigil once, with how often it was won. */
export function countSigils(sigils: readonly string[]): { id: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const id of sigils) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].map(([id, count]) => ({ id, count }));
}
