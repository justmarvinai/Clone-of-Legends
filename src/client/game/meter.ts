/** Rolling samples with percentiles, for the performance overlay. */
export class Samples {
  private readonly data: Float32Array;
  private readonly sorted: Float32Array;
  private count = 0;
  private cursor = 0;

  constructor(size: number) {
    this.data = new Float32Array(size);
    this.sorted = new Float32Array(size);
  }

  add(value: number): void {
    this.data[this.cursor] = value;
    this.cursor = (this.cursor + 1) % this.data.length;
    this.count = Math.min(this.count + 1, this.data.length);
  }

  clear(): void {
    this.count = 0;
    this.cursor = 0;
  }

  get size(): number {
    return this.count;
  }

  average(): number {
    let sum = 0;
    for (let i = 0; i < this.count; i++) sum += this.data[i];
    return this.count ? sum / this.count : 0;
  }

  percentile(share: number): number {
    if (this.count === 0) return 0;
    const view = this.sorted.subarray(0, this.count);
    view.set(this.data.subarray(0, this.count));
    view.sort();
    return view[Math.min(this.count - 1, Math.floor(this.count * share))];
  }
}

export interface PerfReport {
  fps: number;
  /** Frame rate that 99% of the frames reach. */
  lowFps: number;
  frameMs: number;
  tickMs: number;
  tickP99: number;
  inputMs: number;
  inputP95: number;
  inputCount: number;
  calls: number;
  triangles: number;
}

/** Collects everything the milestone budgets talk about. */
export class Meter {
  private readonly intervals = new Samples(600);
  private readonly work = new Samples(600);
  private readonly ticks = new Samples(600);
  private readonly inputs = new Samples(200);
  private readonly pending: { seq: number; at: number }[] = [];

  frame(interval: number, work: number): void {
    // Gaps from a hidden tab or a pause are not frames.
    if (interval < 500) this.intervals.add(interval);
    this.work.add(work);
  }

  tick(cost: number): void {
    this.ticks.add(cost);
  }

  input(seq: number, at: number): void {
    this.pending.push({ seq, at });
    if (this.pending.length > 50) this.pending.shift();
  }

  /** Commands up to `ack` are now on screen. */
  shown(ack: number, now: number): void {
    while (this.pending.length > 0 && this.pending[0].seq <= ack) {
      this.inputs.add(now - this.pending.shift()!.at);
    }
  }

  reset(): void {
    this.intervals.clear();
    this.work.clear();
    this.ticks.clear();
    this.inputs.clear();
    this.pending.length = 0;
  }

  report(calls: number, triangles: number): PerfReport {
    return {
      fps: 1000 / Math.max(0.01, this.intervals.average()),
      lowFps: 1000 / Math.max(0.01, this.intervals.percentile(0.99)),
      frameMs: this.work.average(),
      tickMs: this.ticks.average(),
      tickP99: this.ticks.percentile(0.99),
      inputMs: this.inputs.average(),
      inputP95: this.inputs.percentile(0.95),
      inputCount: this.inputs.size,
      calls,
      triangles,
    };
  }
}
