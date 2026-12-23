import type { QualityLevel } from '../render/quality.ts';
import { Samples } from './meter.ts';

const ORDER: readonly QualityLevel[] = ['high', 'medium', 'low'];
/** Seconds that are not counted after a change, and seconds that are. */
const SETTLE = 3;
const MEASURE = 10;

export interface LevelResult {
  level: QualityLevel;
  fps: number;
  lowFps: number;
  /** Milliseconds of work per frame. The graphics card may not tell. */
  cpuMs: number;
  gpuMs: number | null;
  calls: number;
  triangles: number;
}

export interface BenchmarkState {
  level: QualityLevel;
  /** 0 to 1 over the whole test. */
  progress: number;
}

/** Runs the crowded fight in every quality level and compares them. */
export class Benchmark {
  readonly results: LevelResult[] = [];
  private step = 0;
  private clock = 0;
  private readonly intervals = new Samples(3000);
  private readonly cpu = new Samples(3000);
  private readonly gpu = new Samples(3000);
  private calls = 0;
  private triangles = 0;

  get level(): QualityLevel {
    return ORDER[Math.min(this.step, ORDER.length - 1)];
  }

  get done(): boolean {
    return this.step >= ORDER.length;
  }

  get state(): BenchmarkState {
    const share = (this.step + this.clock / (SETTLE + MEASURE)) / ORDER.length;
    return { level: this.level, progress: Math.min(1, share) };
  }

  /** Returns true when the next level has to be switched on, or the test is over. */
  frame(interval: number, cpu: number, gpu: number | null, calls: number, triangles: number): boolean {
    if (this.done || interval > 1000) return false;
    this.clock += interval / 1000;
    if (this.clock < SETTLE) return false;
    this.intervals.add(interval);
    this.cpu.add(cpu);
    if (gpu !== null) this.gpu.add(gpu);
    this.calls = Math.max(this.calls, calls);
    this.triangles = Math.max(this.triangles, triangles);
    if (this.clock < SETTLE + MEASURE) return false;
    this.results.push({
      level: this.level,
      fps: 1000 / this.intervals.average(),
      lowFps: 1000 / this.intervals.percentile(0.99),
      cpuMs: this.cpu.average(),
      gpuMs: this.gpu.size > 0 ? this.gpu.average() : null,
      calls: this.calls,
      triangles: this.triangles,
    });
    for (const samples of [this.intervals, this.cpu, this.gpu]) samples.clear();
    this.calls = this.triangles = 0;
    this.clock = 0;
    this.step++;
    return true;
  }
}

/** The best looking level that still runs smoothly. */
export function recommend(results: readonly LevelResult[]): QualityLevel {
  const smooth = results.find(({ fps, lowFps }) => fps > 57 && lowFps > 45);
  return smooth?.level ?? 'low';
}
