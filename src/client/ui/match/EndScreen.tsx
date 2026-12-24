import { useEffect, useState } from 'react';
import { useMatch } from '../../game/match.ts';
import { clock } from '../describe.ts';
import { Glyph, type GlyphName } from '../glyphs.tsx';
import panel from '../panel.module.css';
import { text } from '../text.ts';
import css from './EndScreen.module.css';
import { Scoreboard } from './Scoreboard.tsx';

const t = text.score;
/** Time to watch the Daywell fall before the numbers come. */
const PAUSE = 2600;

export function EndScreen({ onLeave, onAgain }: { onLeave: () => void; onAgain: () => void }) {
  const { view, team, feed } = useMatch();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOpen(true), PAUSE);
    return () => clearTimeout(timer);
  }, []);
  const { winner, time, own } = view!;
  const won = winner === team;
  const surrender = feed.some((entry) => entry.kind === 'victory' && entry.surrender);
  const line = surrender ? (won ? t.surrendered : t.weSurrendered) : won ? t.won : t.lost;
  const title = won ? text.news.victory : text.news.defeat;
  const facts: [GlyphName, string, string][] = [
    ['takedown', t.champions, whole(own.damage.champions)],
    ['tower', t.structures, whole(own.damage.structures)],
    ['wild', t.monsters, whole(own.damage.monsters)],
    ['bark', t.taken, whole(own.taken)],
    ['help', t.healed, whole(own.healed)],
    ['gold', t.earned, whole(own.earned)],
    ['lantern', t.lanterns, `${own.lanternsPlaced} / ${own.lanternsBroken}`],
  ];
  return (
    <div className={css.end} data-won={won || undefined} data-open={open || undefined} data-own-clicks>
      <div className={css.title} role="status">
        <h1>{title}</h1>
        <p>
          {line} {t.length}: {clock(time)}
        </p>
      </div>
      {open && (
        <div className={css.card} role="dialog" aria-label={title}>
          <Scoreboard final />
          <dl>
            {facts.map(([glyph, name, value]) => (
              <div key={name}>
                <Glyph name={glyph} size={22} />
                <dd>{value}</dd>
                <dt>{name}</dt>
              </div>
            ))}
          </dl>
          <footer>
            <button type="button" className={panel.button} data-main onClick={onAgain}>
              {text.match.again}
            </button>
            <button type="button" className={panel.button} onClick={onLeave}>
              {text.match.home}
            </button>
          </footer>
        </div>
      )}
    </div>
  );
}

const whole = (value: number) => Math.round(value).toLocaleString('en');
