import { hypot } from '../sim/core/math.ts';
import type { World } from '../sim/core/world.ts';

/** A lane seen by one side: 0 is the own end, `length` the end of the enemy. */
export class LaneLine {
  readonly length: number;
  private readonly xs: number[] = [];
  private readonly ys: number[] = [];
  private readonly at: number[] = [0];

  constructor(points: readonly number[], team: 0 | 1) {
    const count = points.length / 2;
    for (let i = 0; i < count; i++) {
      const k = team === 0 ? i : count - 1 - i;
      this.xs.push(points[k * 2]);
      this.ys.push(points[k * 2 + 1]);
      if (i > 0)
        this.at.push(this.at[i - 1] + hypot(this.xs[i] - this.xs[i - 1], this.ys[i] - this.ys[i - 1]));
    }
    this.length = this.at[count - 1];
  }

  /** How far along the lane a place is, and how far beside it. */
  project(x: number, y: number): { s: number; gap: number } {
    let gap = Infinity;
    let s = 0;
    for (let i = 0; i + 1 < this.xs.length; i++) {
      const dx = this.xs[i + 1] - this.xs[i];
      const dy = this.ys[i + 1] - this.ys[i];
      const long = this.at[i + 1] - this.at[i];
      const t = Math.max(0, Math.min(1, ((x - this.xs[i]) * dx + (y - this.ys[i]) * dy) / (long * long)));
      const away = hypot(x - this.xs[i] - dx * t, y - this.ys[i] - dy * t);
      if (away >= gap) continue;
      gap = away;
      s = this.at[i] + long * t;
    }
    return { s, gap };
  }

  point(s: number): { x: number; y: number } {
    const clamped = Math.max(0, Math.min(this.length, s));
    let i = 0;
    while (i + 2 < this.at.length && this.at[i + 1] < clamped) i++;
    const t = (clamped - this.at[i]) / (this.at[i + 1] - this.at[i]);
    return {
      x: this.xs[i] + (this.xs[i + 1] - this.xs[i]) * t,
      y: this.ys[i] + (this.ys[i + 1] - this.ys[i]) * t,
    };
  }
}

export function lanesOf(world: World, team: 0 | 1): LaneLine[] {
  return (world.map.lanes ?? []).map((points) => new LaneLine(points, team));
}
