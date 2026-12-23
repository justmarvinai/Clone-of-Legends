import { useShallow } from 'zustand/react/shallow';
import { useMatch } from '../../game/match.ts';
import { nameOf } from '../../game/news.ts';
import { secondsUntil } from '../describe.ts';
import { useKeyName } from '../hud/Dial.tsx';
import { text } from '../text.ts';
import css from './Fallen.module.css';

/** Who did it, and how long it takes to come back. */
export function Fallen() {
  const [left, killer] = useMatch(
    useShallow(({ view, feed, player }) => {
      const { heroes, time, winner } = view!;
      const [{ respawnAt }] = heroes;
      if (!respawnAt || winner >= 0) return [0, ''];
      const last = feed.findLast((entry) => entry.kind === 'takedown' && entry.victim === player);
      const by = last?.kind === 'takedown' && heroes.find(({ id }) => id === last.killer);
      return [secondsUntil(respawnAt, time), by ? nameOf(by, heroes) : ''];
    }),
  );
  const shop = useKeyName('shop');
  if (left === 0) return null;
  const t = text.match;
  return (
    <div className={css.fallen} data-testid="fallen">
      <h2>{t.fallen}</h2>
      {killer && (
        <p>
          {t.fallenBy} <b>{killer}</b>
        </p>
      )}
      <p>
        {t.back} <b>{left}</b> {text.seconds}
      </p>
      <p className={css.hint}>
        <kbd>{shop}</kbd> {t.shopWhileDead}
      </p>
    </div>
  );
}
