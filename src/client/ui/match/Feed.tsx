import { memo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { HeroView } from '../../../worker/protocol.ts';
import { type FeedEntry, useMatch } from '../../game/match.ts';
import { listed } from '../../game/news.ts';
import { Glyph } from '../glyphs.tsx';
import { portraits } from '../pictures.ts';
import css from './Feed.module.css';

const SECONDS = 9;
const MOST = 5;

/** Who brought down whom, at the edge of the screen. */
export function Feed() {
  const entries = useMatch(useShallow(({ feed, view }) => listed(feed, view!.time, SECONDS, MOST)));
  const team = useMatch((state) => state.team);
  return (
    <div className={css.feed} aria-live="polite">
      {entries.map((entry) => (
        <Line key={entry.id} entry={entry} team={team} />
      ))}
    </div>
  );
}

const Line = memo(function Line({ entry, team }: { entry: FeedEntry; team: 0 | 1 }) {
  // Champions never change during a match, their pictures and sides can be read once.
  const heroes = useMatch.getState().view!.heroes;
  const find = (id: number) => heroes.find((hero) => hero.id === id);
  if (entry.kind === 'takedown') {
    const victim = find(entry.victim);
    if (!victim) return null;
    const killer = find(entry.killer);
    const helpers = entry.helpers.map(find).filter((hero) => hero !== undefined);
    return (
      <div className={css.line} data-good={victim.team !== team || undefined}>
        <span className={css.helpers}>
          {helpers.map((hero) => (
            <Face key={hero.id} hero={hero} team={team} small />
          ))}
        </span>
        {killer ? <Face hero={killer} team={team} /> : <Glyph name="minion" size={22} />}
        <Glyph name="takedown" size={20} />
        <Face hero={victim} team={team} fallen />
      </div>
    );
  }
  if (entry.kind !== 'fallen') return null;
  const killer = find(entry.killer);
  const kind = entry.def.startsWith('beacon') ? 'beacon' : 'tower';
  return (
    <div className={css.line} data-good={entry.team !== team || undefined}>
      {killer ? <Face hero={killer} team={team} /> : <Glyph name="minion" size={22} />}
      <Glyph name="takedown" size={20} />
      <span className={css.structure} data-tone={entry.team === team ? 'ally' : 'enemy'}>
        <Glyph name={kind} size={24} />
      </span>
    </div>
  );
});

interface FaceProps {
  hero: HeroView;
  team: 0 | 1;
  small?: boolean;
  fallen?: boolean;
}

export function Face({ hero, team, small, fallen }: FaceProps) {
  const self = hero.id === useMatch.getState().player;
  return (
    <img
      className={css.face}
      src={portraits[hero.def]}
      alt=""
      data-tone={self ? 'self' : hero.team === team ? 'ally' : 'enemy'}
      data-small={small || undefined}
      data-fallen={fallen || undefined}
    />
  );
}
