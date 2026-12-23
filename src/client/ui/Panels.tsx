import { useId, useState } from 'react';
import { type CastMode, useSettings } from '../app/settings.ts';
import { recommend } from '../game/benchmark.ts';
import { useHud } from '../game/hud.ts';
import type { Session } from '../game/session.ts';
import type { QualityLevel } from '../render/quality.ts';
import css from './Panels.module.css';
import { text } from './text.ts';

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

function Fact({ name, value }: { name: string; value: string }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <div className={css.row}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="checkbox" checked={on} onChange={(event) => onChange(event.target.checked)} />
    </div>
  );
}

export function PerfPanel({ session }: { session: Session }) {
  const perf = useHud((state) => state.perf);
  if (!perf) return null;
  const t = text.perf;
  const rows: [string, string][] = [
    [t.fps, perf.fps.toFixed(0)],
    [t.low, perf.lowFps.toFixed(0)],
    [t.frame, `${perf.frameMs.toFixed(1)} ms`],
    [t.gpu, perf.gpuMs === null ? '–' : `${perf.gpuMs.toFixed(1)} ms`],
    [t.scale, `${Math.round(perf.scale * 100)} %`],
    [t.tick, `${perf.tickP99.toFixed(2)} ms`],
    [t.input, perf.inputCount ? `${perf.inputMs.toFixed(0)} ms` : '–'],
    [t.draw, String(perf.calls)],
  ];
  return (
    <section className={css.panel} data-side="right" data-testid="perf">
      <h2>{t.title}</h2>
      <dl className={css.facts}>
        {rows.map(([name, value]) => (
          <Fact key={name} name={name} value={value} />
        ))}
      </dl>
      <CopyButton read={() => session.report()} />
    </section>
  );
}

function CopyButton({ read }: { read: () => string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(read());
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button type="button" className={css.button} onClick={copy}>
      {copied ? text.perf.copied : text.perf.copy}
    </button>
  );
}

const LEVELS: readonly QualityLevel[] = ['low', 'medium', 'high'];

/** What the performance test shows while it runs and when it is over. */
export function TestPanel({ onLeave }: { onLeave: () => void }) {
  const { benchmark, results, report } = useHud();
  const t = text.test;
  if (results) {
    const best = recommend(results);
    return (
      <div className={css.veil}>
        <div className={css.menu} role="dialog" aria-label={t.done}>
          <h1>{t.done}</h1>
          <table className={css.table}>
            <thead>
              <tr>
                {t.columns.map((name) => (
                  <th key={name}>{name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.map(({ level, fps, lowFps, cpuMs, gpuMs }) => (
                <tr key={level} data-best={level === best || undefined}>
                  <th>{text.settings[level]}</th>
                  <td>{fps.toFixed(0)}</td>
                  <td>{lowFps.toFixed(0)}</td>
                  <td>{cpuMs.toFixed(1)} ms</td>
                  <td>{gpuMs === null ? '–' : `${gpuMs.toFixed(1)} ms`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            {t.advice}: <b>{text.settings[best]}</b>
          </p>
          <footer>
            <CopyButton read={() => report} />
            <button
              type="button"
              className={css.button}
              data-main
              onClick={() => {
                useSettings.getState().set({ quality: best });
                onLeave();
              }}
            >
              {t.use}
            </button>
            <button type="button" className={css.button} onClick={onLeave}>
              {t.leave}
            </button>
          </footer>
        </div>
      </div>
    );
  }
  if (!benchmark) return null;
  return (
    <section className={css.test} data-testid="benchmark">
      <h2>{t.running}</h2>
      <progress value={benchmark.progress} />
      <p>
        {t.level}: {text.settings[benchmark.level]}
      </p>
      <button type="button" className={css.button} onClick={onLeave}>
        {t.stop}
      </button>
    </section>
  );
}

export function PauseMenu({ session, onLeave }: { session: Session; onLeave: () => void }) {
  const settings = useSettings();
  const t = text.settings;
  const modes: [CastMode, string][] = [
    ['quick', t.quick],
    ['release', t.release],
    ['confirm', t.confirm],
  ];
  return (
    <div className={css.veil}>
      <div className={css.menu} role="dialog" aria-label={text.paused}>
        <h1>{text.paused}</h1>
        <div className={css.columns}>
          <section>
            <h2>{t.title}</h2>
            <fieldset className={css.choice}>
              <legend>{t.castMode}</legend>
              {modes.map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={settings.castMode === mode}
                  onClick={() => settings.set({ castMode: mode })}
                >
                  {label}
                </button>
              ))}
            </fieldset>
            <Toggle
              label={t.camera}
              on={settings.cameraLocked}
              onChange={(cameraLocked) => settings.set({ cameraLocked })}
            />
            <fieldset className={css.choice} data-row>
              <legend>{t.quality}</legend>
              {LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={settings.quality === level}
                  onClick={() => settings.set({ quality: level })}
                >
                  {t[level]}
                </button>
              ))}
            </fieldset>
            <Toggle
              label={t.dynamic}
              on={settings.dynamicResolution}
              onChange={(dynamicResolution) => settings.set({ dynamicResolution })}
            />
            <Slider
              label={t.volume}
              value={settings.volume}
              onChange={(volume) => settings.set({ volume })}
            />
            <Slider label={t.shake} value={settings.shake} onChange={(shake) => settings.set({ shake })} />
            <Toggle
              label={t.overlay}
              on={settings.overlay}
              onChange={(overlay) => settings.set({ overlay })}
            />
          </section>
          <section>
            <h2>{text.keys.title}</h2>
            <KeyList />
          </section>
        </div>
        <footer>
          <button type="button" className={css.button} data-main onClick={() => session.pause(false)}>
            {text.resume}
          </button>
          <button type="button" className={css.button} onClick={() => void toggleFullscreen()}>
            {text.fullscreen}
          </button>
          <button type="button" className={css.button} onClick={onLeave}>
            {text.leave}
          </button>
        </footer>
      </div>
    </div>
  );
}

export function KeyList() {
  return (
    <dl className={css.keys}>
      {text.keys.rows.map(([key, meaning]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{meaning}</dd>
        </div>
      ))}
    </dl>
  );
}

function Slider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className={css.row}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

export async function toggleFullscreen(): Promise<void> {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
}
