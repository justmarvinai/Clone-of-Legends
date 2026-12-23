import type { Unit } from './unit.ts';

const SIZE = 5;

/**
 * Finds units close to a place without looking at all of them. It is filled once per tick, so whoever blinks
 * or appears in the middle of a tick is found one tick later. Good enough for walking and looking around.
 */
export class Neighbours {
  private readonly cols: number;
  private readonly rows: number;
  private readonly minX: number;
  private readonly minY: number;
  private readonly heads: Int32Array;
  private next = new Int32Array(256);
  /** An own copy: the list of the world may change while somebody searches. */
  private readonly units: Unit[] = [];

  constructor(width: number, height: number) {
    this.cols = Math.ceil(width / SIZE) + 1;
    this.rows = Math.ceil(height / SIZE) + 1;
    this.minX = -width / 2;
    this.minY = -height / 2;
    this.heads = new Int32Array(this.cols * this.rows).fill(-1);
  }

  fill(units: readonly Unit[]): void {
    this.units.length = 0;
    for (const unit of units) this.units.push(unit);
    this.heads.fill(-1);
    if (this.next.length < units.length) this.next = new Int32Array(units.length * 2);
    // Backwards, so that every cell lists its units in the order of the world.
    for (let i = units.length - 1; i >= 0; i--) {
      const unit = units[i];
      if (!unit.alive) continue;
      const cell = this.row(unit.y) * this.cols + this.col(unit.x);
      this.next[i] = this.heads[cell];
      this.heads[cell] = i;
    }
  }

  /** Writes the living units whose centre may be within `reach` into `out`, some a little further away. */
  near(x: number, y: number, reach: number, out: Unit[]): Unit[] {
    out.length = 0;
    const col1 = this.col(x + reach);
    const row1 = this.row(y + reach);
    for (let row = this.row(y - reach); row <= row1; row++) {
      for (let col = this.col(x - reach); col <= col1; col++) {
        for (let i = this.heads[row * this.cols + col]; i >= 0; i = this.next[i]) {
          const unit = this.units[i];
          if (unit?.alive) out.push(unit);
        }
      }
    }
    return out;
  }

  private col(x: number): number {
    return Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.minX) / SIZE)));
  }

  private row(y: number): number {
    return Math.max(0, Math.min(this.rows - 1, Math.floor((y - this.minY) / SIZE)));
  }
}

/** Radius of the largest body in the game. Added to every search for units that touch something. */
export const LARGEST = 3.2;
