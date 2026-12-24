import type { BrushPatch, Ledge, MapDef } from '../core/mapdef.ts';
import { distance, pointInPolygon } from '../core/math.ts';
import { stripDistance, Terrain } from '../core/terrain.ts';

export const CELL = 0.5;
const FAR = 1e9;
/** No walking body is larger. Further away from a structure nothing changes. */
const WIDEST = 3.2;
/** Free cells that hang together with fewer others are gaps between rocks. Nobody gets out of them again. */
const POCKET = 12;

const terrains = new WeakMap<MapDef, Terrain>();

/** The land of a map never changes, so all matches on it share one table. */
function terrainOf(map: MapDef): Terrain {
  const terrain = terrains.get(map) ?? new Terrain(map);
  terrains.set(map, terrain);
  return terrain;
}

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
  /** Clearance without the structures. */
  readonly rock: Float32Array;
  private readonly pocket = new Int32Array(POCKET);
  private readonly bodies: { x: number; y: number; radius: number }[] = [];
  readonly blocked: Uint8Array;
  /** Number of the brush patch that covers a cell, 0 for none. */
  readonly brush: Uint8Array;
  /** One-way drops, by the cell where they start. */
  readonly drops = new Map<number, { cell: number; toX: number; toY: number; length: number }>();

  /** The map this grid was made from. */
  readonly map: MapDef;

  constructor(map: MapDef) {
    this.map = map;
    this.cols = Math.round(map.width / CELL);
    this.rows = Math.round(map.height / CELL);
    this.minX = -map.width / 2;
    this.minY = -map.height / 2;
    this.blocked = new Uint8Array(this.cols * this.rows);
    this.clearance = new Float32Array(this.cols * this.rows);
    this.brush = new Uint8Array(this.cols * this.rows);
    if (map.carve) this.block(terrainOf(map));
    for (const obstacle of map.obstacles) this.rasterise(obstacle.points);
    this.computeClearance();
    this.rock = this.clearance.slice();
    for (const [i, patch] of (map.brush ?? []).entries()) this.grow(patch, i + 1);
    for (const ledge of map.ledges ?? []) this.addDrop(ledge);
  }

  private block(terrain: Terrain): void {
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        if (terrain.depthAt(this.xOf(col), this.yOf(row)) > 0) this.blocked[row * this.cols + col] = 1;
      }
    }
  }

  private grow(patch: BrushPatch, id: number): void {
    const reach = patch.width / 2;
    const xs = patch.points.filter((_, i) => i % 2 === 0);
    const ys = patch.points.filter((_, i) => i % 2 === 1);
    const row1 = Math.min(this.rows - 1, this.rowOf(Math.max(...ys) + reach));
    const col1 = Math.min(this.cols - 1, this.colOf(Math.max(...xs) + reach));
    for (let row = Math.max(0, this.rowOf(Math.min(...ys) - reach)); row <= row1; row++) {
      for (let col = Math.max(0, this.colOf(Math.min(...xs) - reach)); col <= col1; col++) {
        const i = row * this.cols + col;
        if (!this.blocked[i] && stripDistance(patch, this.xOf(col), this.yOf(row)) <= 0) this.brush[i] = id;
      }
    }
  }

  /** Every cell near the upper end of a ledge leads down to the same place. */
  private addDrop({ from, to }: Ledge): void {
    const cell = this.rowOf(to[1]) * this.cols + this.colOf(to[0]);
    const length = distance(from[0], from[1], to[0], to[1]);
    const start = this.rowOf(from[1]) * this.cols + this.colOf(from[0]);
    if (this.blocked[cell] || this.blocked[start]) throw new Error(`Ledge at ${from} ends in the rock`);
    this.drops.set(start, {
      cell,
      toX: this.xOf(this.colOf(to[0])),
      toY: this.yOf(this.rowOf(to[1])),
      length,
    });
  }

  brushAt(x: number, y: number): number {
    const col = this.colOf(x);
    const row = this.rowOf(y);
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return 0;
    return this.brush[row * this.cols + col];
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

  /** Something that never moves stands here from now on. Paths lead around it, sight is not affected. */
  occupy(x: number, y: number, radius: number): void {
    this.bodies.push({ x, y, radius });
    this.press(x, y, radius);
  }

  /** What stood here is gone. */
  vacate(x: number, y: number): void {
    const index = this.bodies.findIndex((body) => body.x === x && body.y === y);
    if (index < 0) return;
    const [{ radius }] = this.bodies.splice(index, 1);
    this.eachCell(x, y, radius + WIDEST, (cell) => {
      this.clearance[cell] = this.rock[cell];
    });
    for (const body of this.bodies) this.press(body.x, body.y, body.radius);
  }

  private press(x: number, y: number, radius: number): void {
    this.eachCell(x, y, radius + WIDEST, (cell, gap) => {
      this.clearance[cell] = Math.min(this.clearance[cell], Math.max(0, gap - radius));
    });
  }

  private eachCell(x: number, y: number, reach: number, visit: (cell: number, gap: number) => void): void {
    const col1 = Math.min(this.cols - 1, this.colOf(x + reach));
    const row1 = Math.min(this.rows - 1, this.rowOf(y + reach));
    for (let row = Math.max(0, this.rowOf(y - reach)); row <= row1; row++) {
      for (let col = Math.max(0, this.colOf(x - reach)); col <= col1; col++) {
        visit(row * this.cols + col, distance(x, y, this.xOf(col), this.yOf(row)));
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

  /** True when a unit of this radius can walk the straight segment. Visits every cell the segment touches. */
  lineClear(ax: number, ay: number, bx: number, by: number, radius: number): boolean {
    const { cols, rows, clearance } = this;
    let col = this.colOf(ax);
    let row = this.rowOf(ay);
    const endCol = this.colOf(bx);
    const endRow = this.rowOf(by);
    const dx = bx - ax;
    const dy = by - ay;
    const stepCol = dx > 0 ? 1 : -1;
    const stepRow = dy > 0 ? 1 : -1;
    const perCol = dx === 0 ? Infinity : CELL / Math.abs(dx);
    const perRow = dy === 0 ? Infinity : CELL / Math.abs(dy);
    const edgeX = this.minX + (col + (dx > 0 ? 1 : 0)) * CELL;
    const edgeY = this.minY + (row + (dy > 0 ? 1 : 0)) * CELL;
    let nextCol = dx === 0 ? Infinity : (edgeX - ax) / dx;
    let nextRow = dy === 0 ? Infinity : (edgeY - ay) / dy;
    for (let left = Math.abs(endCol - col) + Math.abs(endRow - row); ; left--) {
      if (col < 0 || row < 0 || col >= cols || row >= rows || clearance[row * cols + col] < radius)
        return false;
      if (left <= 0) return true;
      if (nextCol < nextRow) {
        col += stepCol;
        nextCol += perCol;
      } else {
        row += stepRow;
        nextRow += perRow;
      }
    }
  }

  /** False for cells in tiny pockets that a unit of this radius cannot leave. */
  private leadsOn(start: number, radius: number): boolean {
    const { cols, clearance, pocket } = this;
    pocket[0] = start;
    let count = 1;
    for (let i = 0; i < count; i++) {
      for (let side = 0; side < 4; side++) {
        const cell = pocket[i] + (side < 2 ? 1 : cols) * (side % 2 === 0 ? 1 : -1);
        if (cell < 0 || cell >= clearance.length || clearance[cell] < radius) continue;
        const known = pocket.indexOf(cell);
        if (known >= 0 && known < count) continue;
        pocket[count++] = cell;
        if (count === POCKET) return true;
      }
    }
    return false;
  }

  /** Writes the walkable point closest to (x, y) into `out`. Returns false when there is none. */
  nearestWalkable(x: number, y: number, radius: number, out: { x: number; y: number }): boolean {
    if (this.walkable(x, y, radius) && this.leadsOn(this.rowOf(y) * this.cols + this.colOf(x), radius)) {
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
          if (d < best && this.leadsOn(r * this.cols + c, radius)) {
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
