import type { Stage } from '../render/stage.ts';
import type { Benchmark } from './benchmark.ts';
import type { Meter } from './meter.ts';

/** Numbers about this computer and the picture, as text that can be pasted into a chat. */
export function writeReport(stage: Stage, meter: Meter, benchmark?: Benchmark): string {
  const { renderer, width, height } = stage;
  const { calls, triangles } = stage.counts;
  const round = (value: number | null) => (value === null ? '?' : String(Math.round(value * 100) / 100));
  const perf = meter.report(calls, triangles);
  const facts: [string, string][] = [
    ['build', __BUILD__],
    ['gpu', stage.gpuName()],
    ['picture', `${width}x${height}, screen pixel ratio ${window.devicePixelRatio}`],
    ['cores', String(navigator.hardwareConcurrency)],
    ['browser', navigator.userAgent],
  ];
  if (benchmark) {
    for (const { level, fps, lowFps, cpuMs, gpuMs, calls: c, triangles: t } of benchmark.results) {
      facts.push([
        level,
        `${round(fps)} fps, slowest 1% ${round(lowFps)}, cpu ${round(cpuMs)} ms, gpu ${round(gpuMs)} ms, ${c} calls, ${t} triangles`,
      ]);
    }
    facts.push(['tick', `${round(perf.tickMs)} ms, 99% ${round(perf.tickP99)} ms`]);
  } else {
    facts.push(
      [
        'quality',
        `${stage.level}, pixel ratio ${renderer.getPixelRatio()}, resolution ${round(stage.governor.scale)}`,
      ],
      ...Object.entries(perf).map(([name, value]): [string, string] => [name, round(value)]),
      ['gpuMs', round(stage.timer.value)],
    );
  }
  return ['Sunderlight report', ...facts.map(([name, value]) => `${name}: ${value}`)].join('\n');
}
