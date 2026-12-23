import { memo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { HeroView } from '../../../worker/protocol.ts';
import { itemOf } from '../../game/kit.ts';
import { useMatch } from '../../game/match.ts';
import { secondsUntil } from '../describe.ts';
import { Glyph } from '../glyphs.tsx';
import { icons, itemPicture, oathPictures } from '../pictures.ts';
import { text } from '../text.ts';
import { Face } from './Feed.tsx';
import css from './Scoreboard.module.css';

const t = text.score;
const SLOTS = [0, 1, 2, 3, 4, 5];

/** Both teams with everything that is known about them. */
export function Scoreboard({ final }: { final?: boolean }) {
  const { team, player } = useMatch(useShallow(({ team, player }) => ({ team, player })));
  const heroes = useMatch((state) => state.view!.heroes);
  const time = useMatch((state) => Math.floor(state.view!.time));
  const teams = useMatch((state) => state.view!.teams);
  return (
    <div className={css.board} data-final={final || undefined} data-testid="scoreboard">
      {([team, 1 - team] as const).map((side) => (
        <section key={side} data-tone={side === team ? 'ally' : 'enemy'}>
          <header>
            <h2>{t.sides[side]}</h2>
            <span>
              <Glyph name="takedown" size={17} /> {teams[side].kills}
            </span>
            <span>
              <Glyph name="tower" size={17} /> {teams[side].towers}
            </span>
          </header>
          <div className={css.head}>
            <span />
            <span />
            <span title={t.record}>{t.record_short}</span>
            <span>{t.minions}</span>
            <span>{t.items}</span>
          </div>
          {heroes
            .filter((hero) => hero.team === side)
            .sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role))
            .map((hero) => (
              <Row
                key={hero.id}
                hero={hero}
                team={team}
                self={hero.id === player}
                back={hero.respawnAt ? secondsUntil(hero.respawnAt, time) : 0}
              />
            ))}
        </section>
      ))}
    </div>
  );
}

const ORDER: readonly HeroView['role'][] = ['high', 'wild', 'mid', 'low', 'support'];

interface RowProps {
  hero: HeroView;
  team: 0 | 1;
  self: boolean;
  /** Seconds until the champion returns, 0 while it stands. */
  back: number;
}

const Row = memo(function Row({ hero, team, self, back }: RowProps) {
  const { name } = text.champions[hero.def];
  return (
    <div className={css.row} data-self={self || undefined} data-fallen={back > 0 || undefined}>
      <span className={css.face}>
        <Face hero={hero} team={team} fallen={back > 0} />
        <b>{back > 0 ? back : hero.level}</b>
      </span>
      <span className={css.who}>
        <b>{name}</b>
        <small>
          {self && `${text.match.you} · `}
          {text.roles[hero.role].name}
        </small>
        <span className={css.brought}>
          {hero.talismans.map((id) => (
            <img
              key={id}
              src={icons[`talisman.${id}`]}
              alt=""
              title={text.talismans[`talisman.${id}`].name}
            />
          ))}
          <img src={oathPictures[hero.oaths[0]]} alt="" title={text.oaths[hero.oaths[0]].name} />
        </span>
      </span>
      <span className={css.record}>
        {hero.kills} / {hero.deaths} / {hero.assists}
      </span>
      <span className={css.hits}>{hero.lastHits}</span>
      <span className={css.items}>
        {SLOTS.map((slot) => {
          const id = hero.items[slot];
          return id && itemOf(id) ? (
            <img key={slot} src={itemPicture(id)} alt="" title={text.items[id].name} />
          ) : (
            <i key={slot} />
          );
        })}
      </span>
    </div>
  );
});
