import { memo } from 'react';
import type { HeroView } from '../../../worker/protocol.ts';
import { useMatch } from '../../game/match.ts';
import type { Session } from '../../game/session.ts';
import { secondsUntil } from '../describe.ts';
import { percent } from '../hud/Dial.tsx';
import { portraits } from '../pictures.ts';
import { text } from '../text.ts';
import css from './Allies.module.css';

/** The four friends: health, ultimate, and the way to look at them. */
export function Allies({ session }: { session: Session }) {
  const heroes = useMatch((state) => state.view!.heroes);
  const time = useMatch((state) => state.view!.time);
  const team = useMatch((state) => state.team);
  return (
    <div className={css.allies}>
      {heroes
        .slice(1)
        .filter((hero) => hero.team === team)
        .map((hero) => (
          <Ally
            key={hero.id}
            hero={hero}
            back={hero.respawnAt ? secondsUntil(hero.respawnAt, time) : 0}
            session={session}
          />
        ))}
    </div>
  );
}

const Ally = memo(function Ally({ hero, back, session }: { hero: HeroView; back: number; session: Session }) {
  const { x, y, level, health, mana, ultimate, def, role } = hero;
  return (
    <button
      type="button"
      className={css.ally}
      data-fallen={back > 0 || undefined}
      title={`${text.champions[def].name}, ${text.roles[role].name}`}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        session.look(x, y);
      }}
      onPointerUp={() => session.lookBack()}
      onLostPointerCapture={() => session.lookBack()}
    >
      <img src={portraits[def]} alt="" draggable={false} />
      {back > 0 && <span className={css.back}>{back}</span>}
      <b>{level}</b>
      {ultimate && back === 0 && <i className={css.ultimate} />}
      <span className={css.bar} style={percent(back > 0 ? 0 : health)} data-kind="health" />
      <span className={css.bar} style={percent(back > 0 ? 0 : mana)} data-kind="mana" />
    </button>
  );
});
