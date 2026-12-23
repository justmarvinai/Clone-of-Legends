import type { MapDef } from '../core/defs.ts';
import { distance, pointInPolygon } from '../core/math.ts';

export const CELL = 0.5;
const FAR = 1e9;

/**
 * Walkability of a map. Every cell knows its clearance, the distance to the nearest obstacle,
 * so one grid serves units of every size.
 */
export class NavGrid {
  readonly cols: number;
  readonly rows: number;
  readonly minX: number;
  readonly minY: number;
  readonly clearance: Float32Array;
  private readonly blocked: Uint8Array;

  constructor(map: MapDef) {
    this.cols = Math.round(map.width / CELL);
    this.rows = Math.round(map.height / CELL);
    this.minX = -map.width / 2;
    this.minY = -map.height / 2;
    this.blocked = new Uint8Array(this.cols * this.rows);
    this.clearance = new Float32Array(this.cols * this.rows);
    for (const obstacle of map.obstacles) this.rasterise(obstacle.points);
    this.computeClearance();
  }

  private rasterise(points: readonly number[]): void {
    let x0 = FAR;
    let y0 = FAR;
    let x1 = -FAR;
    let y1 = -FAR;
    for (let i = 0; i < points.length; i += 2) {
      x0 = Math.min(x0, points[i]);
      x1 = Math.max(x1, points[i]);
      y0 = Math.min(y0, points[i + 1]);
      y1 = Math.max(y1, points[i + 1]);
    }
    for (let row = Math.max(0, this.rowOf(y0)); row <= Math.min(this.rows - 1, this.rowOf(y1)); row++) {
      for (let col = Math.max(0, this.colOf(x0)); col <= Math.min(this.cols - 1, this.colOf(x1)); col++) {
        if (pointInPolygon(this.xOf(col), this.yOf(row), points)) this.blocked[row * this.cols + col] = 1;
      }
    }
  }

  /** Exact Euclidean distance transform, one pass per axis (Felzenszwalb and Huttenlocher). */
  private computeClearance(): void {
    const { cols, rows } = this;
    // A blocked frame around the map makes the border behave like a wall.
    const w = cols + 2;
    const h = rows + 2;
    const field = new Float64Array(w * h);
    for (let row = 0; row < h; row++) {
      for (let col = 0; col < w; col++) {
        const border = row === 0 || col === 0 || row === h - 1 || col === w - 1;
        const solid = border || this.blocked[(row - 1) * cols + (col - 1)] === 1;
        field[row * w + col] = solid ? 0 : FAR;
      }
    }
    const size = Math.max(w, h);
    const line = new Float64Array(size);
    const out = new Float64Array(size);
    const hull = new Int32Array(size);
    const cuts = new Float64Array(size + 1);
    for (let col = 0; col < w; col++) {
      for (let row = 0; row < h; row++) line[row] = field[row * w + col];
      transformLine(line, h, out, hull, cuts);
      for (let row = 0; row < h; row++) field[row * w + col] = out[row];
    }
    for (let row = 0; row < h; row++) {
      for (let col = 0; col < w; col++) line[col] = field[row * w + col];
      transformLine(line, w, out, hull, cuts);
      for (let col = 0; col < w; col++) field[row * w + col] = out[col];
    }
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        // Half a cell less: distance to the edge of the blocked cell instead of its centre.
        const cells = Math.sqrt(field[(row + 1) * w + col + 1]) - 0.5;
        this.clearance[row * cols + col] = Math.max(0, cells * CELL);
      }
    }
  }

  colOf(x: number): number {
    return Math.floor((x - this.minX) / CELL);
  }
  rowOf(y: number): number {
    return Math.floor((y - this.minY) / CELL);
  }
  xOf(col: number): number {
    return this.minX + (col + 0.5) * CELL;
  }
  yOf(row: number): number {
    return this.minY + (row + 0.5) * CELL;
  }

  walkable(x: number, y: number, radius: number): boolean {
    const col = this.colOf(x);
    const row = this.rowOf(y);
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return false;
    return this.clearance[row * this.cols + col] >= radius;
  }

  /** True when a unit of this radius can walk the straight segment. */
  lineClear(ax: number, ay: number, bx: number, by: number, radius: number): boolean {
    const length = distance(ax, ay, bx, by);
    const steps = Math.max(1, Math.ceil(length / (CELL * 0.4)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (!this.walkable(ax + (bx - ax) * t, ay + (by - ay) * t, radius)) return false;
    }
    return true;
  }

  /** Writes the walkable point closest to (x, y) into `out`. Returns false when there is none. */
  nearestWalkable(x: number, y: number, radius: number, out: { x: number; y: number }): boolean {
    if (this.walkable(x, y, radius)) {
      out.x = x;
      out.y = y;
      return true;
    }
    const col = Math.min(this.cols - 1, Math.max(0, this.colOf(x)));
    const row = Math.min(this.rows - 1, Math.max(0, this.rowOf(y)));
    let best = FAR;
    const limit = Math.max(this.cols, this.rows);
    for (let ring = 0; ring < limit; ring++) {
      // Every cell of this ring is at least (ring - 1) cells away.
      if ((ring - 1) * CELL > best) break;
      for (let r = row - ring; r <= row + ring; r++) {
        if (r < 0 || r >= this.rows) continue;
        const edgeRow = r === row - ring || r === row + ring;
        const step = edgeRow || ring === 0 ? 1 : ring * 2;
        for (let c = col - ring; c <= col + ring; c += step) {
          if (c < 0 || c >= this.cols || this.clearance[r * this.cols + c] < radius) continue;
          const d = distance(x, y, this.xOf(c), this.yOf(r));
          if (d < best) {
            best = d;
            out.x = this.xOf(c);
            out.y = this.yOf(r);
          }
        }
      }
    }
    return best < FAR;
  }
}

function transformLine(
  f: Float64Array,
  n: number,
  out: Float64Array,
  hull: Int32Array,
  cuts: Float64Array,
): void {
  let k = 0;
  hull[0] = 0;
  cuts[0] = -Infinity;
  cuts[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = intersect(f, q, hull[k]);
    while (s <= cuts[k]) {
      k--;
      s = intersect(f, q, hull[k]);
    }
    k++;
    hull[k] = q;
    cuts[k] = s;
    cuts[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (cuts[k + 1] < q) k++;
    const d = q - hull[k];
    out[q] = d * d + f[hull[k]];
  }
}

function intersect(f: Float64Array, q: number, p: number): number {
  return (f[q] + q * q - (f[p] + p * p)) / (2 * q - 2 * p);
}
