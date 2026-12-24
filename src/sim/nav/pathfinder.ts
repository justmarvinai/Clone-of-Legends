import { CELL, type NavGrid } from './grid.ts';
import { Landmarks } from './landmarks.ts';

const DIAGONAL = Math.SQRT2;
/** Maps with more cells than this get landmarks, which keep long searches short. */
const BIG = 60_000;
const STEP_COL = [1, -1, 0, 0, 1, 1, -1, -1];
const STEP_ROW = [0, 0, 1, -1, 1, -1, 1, -1];

/** A* over the grid followed by line-of-sight smoothing. All buffers are reused between searches. */
export class Pathfinder {
  private readonly grid: NavGrid;
  private readonly cost: Float32Array;
  private readonly score: Float32Array;
  private readonly parent: Int32Array;
  private readonly seen: Uint32Array;
  private readonly closed: Uint32Array;
  private readonly heap: Int32Array;
  private heapSize = 0;
  private generation = 0;
  private readonly cells: number[] = [];
  private readonly goal = { x: 0, y: 0 };
  private readonly landmarks: Landmarks | null;
  /** Cells expanded by the last search, for the performance report. */
  expanded = 0;

  constructor(grid: NavGrid) {
    this.grid = grid;
    const size = grid.cols * grid.rows;
    this.cost = new Float32Array(size);
    this.score = new Float32Array(size);
    this.parent = new Int32Array(size);
    this.seen = new Uint32Array(size);
    this.closed = new Uint32Array(size);
    this.heap = new Int32Array(size * 8);
    this.landmarks = size > BIG ? new Landmarks(grid) : null;
  }

  /**
   * Fills `out` with waypoints (flat x, y pairs, start excluded). Goals inside obstacles are moved to the
   * closest free point. Unreachable goals lead to the closest point that can be reached.
   */
  find(sx: number, sy: number, tx: number, ty: number, radius: number, out: number[]): boolean {
    out.length = 0;
    this.expanded = 0;
    const { grid, goal } = this;
    if (!grid.nearestWalkable(tx, ty, radius, goal)) return false;
    if (grid.lineClear(sx, sy, goal.x, goal.y, radius)) {
      out.push(goal.x, goal.y);
      return true;
    }
    const goalX = goal.x;
    const goalY = goal.y;
    if (!grid.nearestWalkable(sx, sy, radius, goal)) return false;
    const start = grid.rowOf(goal.y) * grid.cols + grid.colOf(goal.x);
    const target = grid.rowOf(goalY) * grid.cols + grid.colOf(goalX);
    const end = this.search(start, target, radius);
    this.smooth(sx, sy, start, end, radius, out);
    if (end === target) {
      out[out.length - 2] = goalX;
      out[out.length - 1] = goalY;
    }
    return true;
  }

  private search(start: number, target: number, radius: number): number {
    const { cols, rows, clearance } = this.grid;
    const generation = ++this.generation;
    const targetCol = target % cols;
    const targetRow = (target - targetCol) / cols;
    const { landmarks } = this;
    const { drops } = this.grid;
    landmarks?.aim(start, target);
    this.heapSize = 0;
    this.cost[start] = 0;
    this.score[start] = octile((start % cols) - targetCol, Math.floor(start / cols) - targetRow);
    this.parent[start] = start;
    this.seen[start] = generation;
    this.push(start);
    let nearest = start;
    let nearestDistance = this.score[start];
    while (this.heapSize > 0) {
      const cell = this.pop();
      if (cell === target) return target;
      if (this.closed[cell] === generation) continue;
      this.closed[cell] = generation;
      this.expanded++;
      const col = cell % cols;
      const row = (cell - col) / cols;
      const drop = drops.size > 0 ? drops.get(cell) : undefined;
      if (drop && this.closed[drop.cell] !== generation) {
        const cost = this.cost[cell] + drop.length / CELL;
        if (this.seen[drop.cell] !== generation || cost < this.cost[drop.cell]) {
          this.seen[drop.cell] = generation;
          this.cost[drop.cell] = cost;
          this.parent[drop.cell] = cell;
          this.score[drop.cell] = cost;
          this.push(drop.cell);
        }
      }
      for (let i = 0; i < 8; i++) {
        const c = col + STEP_COL[i];
        const r = row + STEP_ROW[i];
        if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
        const next = r * cols + c;
        if (this.closed[next] === generation || clearance[next] < radius) continue;
        if (i > 3 && (clearance[row * cols + c] < radius || clearance[r * cols + col] < radius)) continue;
        const cost = this.cost[cell] + (i > 3 ? DIAGONAL : 1);
        if (this.seen[next] === generation && cost >= this.cost[next]) continue;
        const remaining = octile(c - targetCol, r - targetRow);
        const ahead = landmarks ? Math.max(remaining, landmarks.estimate(next)) : remaining;
        this.seen[next] = generation;
        this.cost[next] = cost;
        this.parent[next] = cell;
        this.score[next] = cost + ahead * 1.001;
        this.push(next);
        if (remaining < nearestDistance) {
          nearestDistance = remaining;
          nearest = next;
        }
      }
    }
    return nearest;
  }

  private smooth(sx: number, sy: number, start: number, end: number, radius: number, out: number[]): void {
    const { grid, cells } = this;
    cells.length = 0;
    for (let cell = end; cell !== start; cell = this.parent[cell]) cells.push(cell);
    cells.push(start);
    let fromX = sx;
    let fromY = sy;
    let i = cells.length - 1;
    while (i > 0) {
      // A drop has to be walked to exactly, then it carries the unit down.
      if (this.isDrop(cells[i], cells[i - 1])) {
        const { toX, toY } = grid.drops.get(cells[i])!;
        const col = cells[i] % grid.cols;
        out.push(grid.xOf(col), grid.yOf((cells[i] - col) / grid.cols), toX, toY);
        fromX = toX;
        fromY = toY;
        i--;
        continue;
      }
      // Furthest later cell that is visible: gallop forward, then refine.
      let reach = i - 1;
      let stride = 1;
      while (stride > 0) {
        const probe = Math.max(0, reach - stride);
        const visible =
          probe < reach && !this.dropsBetween(reach, probe) && this.sees(fromX, fromY, cells[probe], radius);
        if (visible) {
          reach = probe;
          stride *= 2;
        } else {
          stride = Math.floor(stride / 2);
        }
      }
      i = reach;
      const col = cells[i] % grid.cols;
      fromX = grid.xOf(col);
      fromY = grid.yOf((cells[i] - col) / grid.cols);
      out.push(fromX, fromY);
    }
    if (out.length === 0) out.push(sx, sy);
  }

  private isDrop(from: number, to: number): boolean {
    return this.grid.drops.size > 0 && this.grid.drops.get(from)?.cell === to;
  }

  private dropsBetween(first: number, last: number): boolean {
    if (this.grid.drops.size === 0) return false;
    for (let i = first; i > last; i--) if (this.isDrop(this.cells[i], this.cells[i - 1])) return true;
    return false;
  }

  private sees(x: number, y: number, cell: number, radius: number): boolean {
    const col = cell % this.grid.cols;
    return this.grid.lineClear(
      x,
      y,
      this.grid.xOf(col),
      this.grid.yOf((cell - col) / this.grid.cols),
      radius,
    );
  }

  private push(cell: number): void {
    const { heap, score } = this;
    let i = this.heapSize++;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (score[heap[up]] <= score[cell]) break;
      heap[i] = heap[up];
      i = up;
    }
    heap[i] = cell;
  }

  private pop(): number {
    const { heap, score } = this;
    const top = heap[0];
    const last = heap[--this.heapSize];
    let i = 0;
    for (;;) {
      let child = i * 2 + 1;
      if (child >= this.heapSize) break;
      if (child + 1 < this.heapSize && score[heap[child + 1]] < score[heap[child]]) child++;
      if (score[heap[child]] >= score[last]) break;
      heap[i] = heap[child];
      i = child;
    }
    heap[i] = last;
    return top;
  }
}

function octile(dc: number, dr: number): number {
  const a = Math.abs(dc);
  const b = Math.abs(dr);
  return a > b ? a + (DIAGONAL - 1) * b : b + (DIAGONAL - 1) * a;
}
