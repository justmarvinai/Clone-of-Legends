import { useState } from 'react';
import { useHud } from '../../game/hud.ts';
import type { Session } from '../../game/session.ts';
import css from '../panel.module.css';
import { text } from '../text.ts';
import { Fact, Slider, Toggle } from '../widgets.tsx';

const MAX_LEVEL = 16;
/** The slider moves the line between day and dusk this far to each side, in units. */
const DAYLIGHT_REACH = 48;

export function TrainingPanel({ session, startLevel }: { session: Session; startLevel: number }) {
  const [noCooldowns, setNoCooldowns] = useState(false);
  const [freeMana, setFreeMana] = useState(false);
  const [opponent, setOpponent] = useState(true);
  const [daylight, setDaylight] = useState(0.5);
  const { dps, lastHit, attacksPerSecond, range, level } = useHud();
  const shown = level || startLevel;
  const t = text.training;
  const setLevel = (next: number) => session.train({ type: 'setLevel', level: next });
  return (
    <section className={css.panel} data-side="left" data-testid="training">
      <h2>{t.title}</h2>
      <div className={css.row}>
        <span>{t.level}</span>
        <span className={css.stepper}>
          <button type="button" aria-label="-" disabled={shown <= 1} onClick={() => setLevel(shown - 1)}>
            −
          </button>
          <b>{shown}</b>
          <button
            type="button"
            aria-label="+"
            disabled={shown >= MAX_LEVEL}
            onClick={() => setLevel(shown + 1)}
          >
            +
          </button>
        </span>
      </div>
      <Toggle
        label={t.noCooldowns}
        on={noCooldowns}
        onChange={(on) => {
          setNoCooldowns(on);
          session.train({ type: 'noCooldowns', on });
        }}
      />
      <Toggle
        label={t.freeMana}
        on={freeMana}
        onChange={(on) => {
          setFreeMana(on);
          session.train({ type: 'freeMana', on });
        }}
      />
      <Toggle
        label={t.opponent}
        on={opponent}
        onChange={(on) => {
          setOpponent(on);
          session.train({ type: 'opponent', on });
        }}
      />
      <Slider
        label={t.daylight}
        value={daylight}
        onChange={(value) => {
          setDaylight(value);
          session.setDaylight((value - 0.5) * DAYLIGHT_REACH * 2);
        }}
      />
      <button type="button" className={css.button} onClick={() => session.train({ type: 'resetUnits' })}>
        {t.reset}
      </button>
      <dl className={css.facts}>
        <Fact name={t.dps} value={dps > 0 ? dps.toFixed(0) : '–'} />
        <Fact name={t.lastHit} value={lastHit > 0 ? lastHit.toFixed(0) : '–'} />
        <Fact name={t.attacks} value={attacksPerSecond.toFixed(2)} />
        <Fact name={t.range} value={range.toFixed(1)} />
      </dl>
    </section>
  );
}
