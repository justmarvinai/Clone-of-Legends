import { useHud } from '../game/hud.ts';
import type { Session } from '../game/session.ts';
import css from './panel.module.css';
import { text } from './text.ts';
import { CopyButton, Fact } from './widgets.tsx';

export function PerfPanel({ session, side }: { session: Session; side: 'left' | 'right' }) {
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
    <section className={css.panel} data-side={side} data-testid="perf">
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
