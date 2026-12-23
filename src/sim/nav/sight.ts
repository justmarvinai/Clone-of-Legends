import { CELL, type NavGrid } from './grid.ts';

/** Edge of a sight cell in units. */
export const SIGHT_CELL = 1;
const PER_CELL = SIGHT_CELL / CELL;

/** What a team sees: one cell per square unit. Rock and other people's brush stop every look. */
export class SightGrid {
  readonly cols: number;
  readonly rows: number;
  private readonly minX: number;
  private readonly minY: number;
  private readonly solid: Uint8Array;
  private readonly brush: Uint8Array;
  /** Per team: 1 where it sees. */
  readonly seen: readonly [Uint8Array, Uint8Array];

  constructor(grid: NavGrid) {
    this.cols = Math.ceil(grid.cols / PER_CELL);
    this.rows = Math.ceil(grid.rows / PER_CELL);
    this.minX = grid.minX;
    this.minY = grid.minY;
    const size = this.cols * this.rows;
    this.solid = new Uint8Array(size);
    this.brush = new Uint8Array(size);
    this.seen = [new Uint8Array(size), new Uint8Array(size)];
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        let blocked = 0;
        let covered = 0;
        for (let r = row * PER_CELL; r < Math.min(grid.rows, (row + 1) * PER_CELL); r++) {
          for (let c = col * PER_CELL; c < Math.min(grid.cols, (col + 1) * PER_CELL); c++) {
            const i = r * grid.cols + c;
            blocked += grid.blocked[i];
            if (grid.brush[i]) covered = grid.brush[i];
          }
        }
        this.solid[row * this.cols + col] = blocked >= 2 ? 1 : 0;
        if (blocked < 2) this.brush[row * this.cols + col] = covered;
      }
    }
  }

  clear(team: 0 | 1): void {
    this.seen[team].fill(0);
  }

  private indexOf(x: number, y: number): number {
    const col = Math.min(this.cols - 1, Math.max(0, Math.floor((x - this.minX) / SIGHT_CELL)));
    const row = Math.min(this.rows - 1, Math.max(0, Math.floor((y - this.minY) / SIGHT_CELL)));
    return row * this.cols + col;
  }

  sees(team: 0 | 1, x: number, y: number): boolean {
    return this.seen[team][this.indexOf(x, y)] === 1;
  }

  /** Marks everything one pair of eyes can see. */
  look(team: 0 | 1, x: number, y: number, radius: number): void {
    const { cols, rows, solid, brush } = this;
    const seen = this.seen[team];
    const start = this.indexOf(x, y);
    const col = start % cols;
    const row = (start - col) / cols;
    const own = brush[start];
    seen[start] = 1;
    for (const ray of raysFor(Math.round(radius / SIGHT_CELL))) {
      for (let i = 0; i < ray.length; i += 2) {
        const c = col + ray[i];
        const r = row + ray[i + 1];
        if (c < 0 || r < 0 || c >= cols || r >= rows) break;
        const cell = r * cols + c;
        if (brush[cell] !== 0 && brush[cell] !== own) break;
        seen[cell] = 1;
        if (solid[cell]) break;
      }
    }
  }
}

const rays = new Map<number, Int8Array[]>();

/** Straight lines of cells from the middle to the rim of a circle. Together they touch every cell inside. */
function raysFor(radius: number): Int8Array[] {
  const known = rays.get(radius);
  if (known) return known;
  const made: Int8Array[] = [];
  for (let i = -radius; i <= radius; i++) {
    made.push(ray(i, -radius, radius), ray(i, radius, radius));
    if (Math.abs(i) < radius) made.push(ray(-radius, i, radius), ray(radius, i, radius));
  }
  rays.set(radius, made);
  return made;
}

function ray(toCol: number, toRow: number, radius: number): Int8Array {
  const steps = Math.max(Math.abs(toCol), Math.abs(toRow));
  const cells: number[] = [];
  for (let i = 1; i <= steps; i++) {
    const c = Math.round((toCol * i) / steps);
    const r = Math.round((toRow * i) / steps);
    if (c * c + r * r > radius * radius + 1) break;
    cells.push(c, r);
  }
  return Int8Array.from(cells);
}
