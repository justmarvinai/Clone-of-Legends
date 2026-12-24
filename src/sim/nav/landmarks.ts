import type { MapDef } from '../core/mapdef.ts';
import { CELL, type NavGrid } from './grid.ts';

const COUNT = 10;
/** The tables are made for a body of this size. For others they are a close guess. */
const BODY = 0.75;
/** Landmarks that are looked at per search: the ones that say most about start and goal. */
const ACTIVE = 3;
const FAR = 65535;
const STEP_COL = [1, -1, 0, 0, 1, 1, -1, -1];
const STEP_ROW = [0, 0, 1, -1, 1, -1, 1, -1];

/**
 * Walking distances from a few places at the rim of the map to every cell. The difference between two of them
 * is a lower bound for the way between two cells, far better than the straight line in a maze of rocks.
 */
export class Landmarks {
  private readonly tables: readonly Uint16Array[];
  private readonly active: { table: Uint16Array; goal: number }[] = [];

  constructor(grid: NavGrid) {
    this.tables = known.get(grid.map) ?? survey(grid);
    known.set(grid.map, this.tables);
  }

  /** Picks the landmarks that help most between two cells. */
  aim(start: number, goal: number): void {
    const gains = this.tables
      .map((table) => ({ table, gain: Math.abs(table[start] - table[goal]) }))
      .filter(({ table }) => table[start] !== FAR && table[goal] !== FAR);
    gains.sort((a, b) => b.gain - a.gain);
    this.active.length = 0;
    for (const { table } of gains.slice(0, ACTIVE)) this.active.push({ table, goal: table[goal] });
  }

  /** At least this many cells of way are left. */
  estimate(cell: number): number {
    let most = 0;
    for (const { table, goal } of this.active) {
      const way = table[cell];
      if (way === FAR) continue;
      const gap = way > goal ? way - goal : goal - way;
      if (gap > most) most = gap;
    }
    return most / SCALE;
  }
}

/** They only depend on the map, so all matches on it share them. */
const known = new WeakMap<MapDef, readonly Uint16Array[]>();

function survey(grid: NavGrid): Uint16Array[] {
  const size = grid.cols * grid.rows;
  const tables: Uint16Array[] = [];
  const closest = new Uint16Array(size).fill(FAR);
  let next = firstFree(grid);
  for (let i = 0; i < COUNT; i++) {
    const table = flood(grid, next);
    tables.push(table);
    // The next landmark is the place that is furthest away from all others.
    let best = 0;
    for (let cell = 0; cell < size; cell++) {
      if (table[cell] < closest[cell]) closest[cell] = table[cell];
      if (closest[cell] !== FAR && closest[cell] > best) {
        best = closest[cell];
        next = cell;
      }
    }
  }
  return tables;
}

/** Distances are kept in tenths of a cell. */
const SCALE = 10;
/** Longer than the longest single step, which is a jump down a ledge. */
const RING = 512;

function firstFree({ rock }: NavGrid): number {
  for (let cell = 0; cell < rock.length; cell++) if (rock[cell] >= BODY) return cell;
  return 0;
}

/**
 * Walking distance from one cell to all others. Straight steps cost 10, diagonal ones 14. Ledges count in both
 * directions here: the tables may promise too little way, never too much, or the search would miss the jump.
 */
function flood(grid: NavGrid, start: number): Uint16Array {
  // Structures can fall, so they do not count. Without them the tables never promise too much.
  const { cols, rows, rock: clearance } = grid;
  const out = new Uint16Array(cols * rows).fill(FAR);
  // Costs are small whole numbers, so a ring of buckets replaces a heap.
  const buckets: number[][] = Array.from({ length: RING }, () => []);
  out[start] = 0;
  buckets[0].push(start);
  let open = 1;
  const jumps = new Map<number, { cell: number; way: number }[]>();
  for (const [from, { cell, length }] of grid.drops) {
    const way = Math.min(RING - 1, Math.floor((length / CELL) * SCALE));
    jumps.set(from, [...(jumps.get(from) ?? []), { cell, way }]);
    jumps.set(cell, [...(jumps.get(cell) ?? []), { cell: from, way }]);
  }
  const reach = (next: number, way: number) => {
    if (way >= out[next]) return;
    out[next] = way;
    buckets[way % RING].push(next);
    open++;
  };
  for (let cost = 0; open > 0; cost++) {
    const bucket = buckets[cost % RING];
    for (let k = 0; k < bucket.length; k++) {
      const cell = bucket[k];
      open--;
      if (out[cell] !== cost) continue;
      const col = cell % cols;
      const row = (cell - col) / cols;
      for (let i = 0; i < 8; i++) {
        const c = col + STEP_COL[i];
        const r = row + STEP_ROW[i];
        if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
        const next = r * cols + c;
        if (clearance[next] < BODY) continue;
        if (i > 3 && (clearance[row * cols + c] < BODY || clearance[r * cols + col] < BODY)) continue;
        reach(next, cost + (i > 3 ? 14 : 10));
      }
      for (const jump of jumps.get(cell) ?? []) reach(jump.cell, cost + jump.way);
    }
    bucket.length = 0;
  }
  return out;
}
