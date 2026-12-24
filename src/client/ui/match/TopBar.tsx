import { useShallow } from 'zustand/react/shallow';
import type { GiantView, TeamView } from '../../../worker/protocol.ts';
import { useMatch } from '../../game/match.ts';
import { countSigils } from '../../game/news.ts';
import { clock, describeSigil } from '../describe.ts';
import { Glyph, type GlyphName } from '../glyphs.tsx';
import { Tip, useHover } from '../Tip.tsx';
import { text } from '../text.ts';
import css from './TopBar.module.css';

/** Time, takedowns and towers of both sides, their Sigils, and when the giants come. */
export function TopBar() {
  const team = useMatch((state) => state.team);
  const [own, enemy] = useMatch(useShallow(({ view }) => [view!.teams[team], view!.teams[1 - team]]));
  const time = useMatch((state) => clock(state.view!.time));
  const giants = useMatch((state) => state.view!.giants);
  const [kills, deaths, assists, lastHits] = useMatch(
    useShallow(({ view }) => {
      const { kills, deaths, assists, lastHits } = view!.heroes[0];
      return [kills, deaths, assists, lastHits];
    }),
  );
  return (
    <div className={css.top} data-testid="topbar">
      <div className={css.bar}>
        <Side view={own} tone="ally" />
        <span className={css.dial}>
          <time>{time}</time>
        </span>
        <Side view={enemy} tone="enemy" />
      </div>
      <div className={css.below}>
        <Sigils ids={own.sigils} tone="ally" />
        <div className={css.giants}>
          {giants.map((giant) => (
            <Giant key={giant.kind} giant={giant} />
          ))}
        </div>
        <Sigils ids={enemy.sigils} tone="enemy" />
      </div>
      <div className={css.record} title={text.score.record}>
        <Glyph name="takedown" size={15} />
        <b>
          {kills} / {deaths} / {assists}
        </b>
        <Glyph name="minion" size={15} />
        <b>{lastHits}</b>
      </div>
    </div>
  );
}

function Side({ view, tone }: { view: TeamView; tone: 'ally' | 'enemy' }) {
  return (
    <div className={css.side} data-tone={tone}>
      <span className={css.towers} title={text.score.towers}>
        <Glyph name="tower" size={18} />
        {view.towers}
      </span>
      <b>{view.kills}</b>
    </div>
  );
}

function Sigils({ ids, tone }: { ids: readonly string[]; tone: 'ally' | 'enemy' }) {
  return (
    <div className={css.sigils} data-tone={tone}>
      {countSigils(ids).map(({ id, count }) => (
        <Sigil key={id} id={id} count={count} />
      ))}
    </div>
  );
}

function Sigil({ id, count }: { id: string; count: number }) {
  const [hovered, hover] = useHover();
  return (
    <span className={css.sigil} data-twice={count > 1 || undefined} {...hover}>
      <Glyph name={id as GlyphName} size={17} />
      {hovered && <Tip about={describeSigil(id, count)} place="below" />}
    </span>
  );
}

/** Counts down to a giant. Shines while it is there. */
function Giant({ giant: { kind, up, nextAt } }: { giant: GiantView }) {
  const left = useMatch((state) => nextAt - state.view!.time);
  if (!up && nextAt <= 0) return null;
  return (
    <span className={css.giant} data-up={up || undefined} title={text.giants[kind]}>
      <Glyph name={kind} size={17} />
      {up ? text.giants[kind] : clock(Math.ceil(left))}
    </span>
  );
}
