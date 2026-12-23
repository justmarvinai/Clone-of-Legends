import { useSettings } from '../../app/settings.ts';
import { recommend } from '../../game/benchmark.ts';
import { useHud } from '../../game/hud.ts';
import css from '../panel.module.css';
import { text } from '../text.ts';
import { CopyButton } from '../widgets.tsx';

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
