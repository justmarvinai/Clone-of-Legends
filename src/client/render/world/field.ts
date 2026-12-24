import { DataTexture, LinearFilter, RGBAFormat } from 'three';
import { borderAt } from '../../../sim/core/daylight.ts';
import type { MapDef } from '../../../sim/core/mapdef.ts';
import type { Terrain } from '../../../sim/core/terrain.ts';
import type { MatchView } from '../../../worker/protocol.ts';
import { worldLight } from '../light/world.ts';
import { ease } from '../motion.ts';

/** Ground outside the playable area that still gets light and paint. */
export const MARGIN = 26;
/** Width of the band in which day turns into dusk. */
const DUSK_WIDTH = 11;
/** The edge of the seen area is this soft, in units. */
const SOFT = 2.2;
const LAMP_REACH = 7;
/** Rock is lit up to this many units behind the open land that is seen. */
const ROCK_SIGHT = 9;

/** Daylight for a distance to the border. */
function daylight(x: number, border: number): number {
  const t = Math.min(1, Math.max(0, 0.5 - (x - border) / DUSK_WIDTH));
  return t * t * (3 - 2 * t);
}

export interface Watcher {
  x: number;
  y: number;
  sight: number;
}

/** Keeps the texture with daylight, lamp light and vision up to date. One texel per square unit. */
export class LightField {
  private readonly cols: number;
  private readonly rows: number;
  private readonly minX: number;
  private readonly minY: number;
  private readonly data: Uint8Array;
  private readonly seen: Float32Array;
  private readonly wanted: Float32Array;
  private readonly texture: DataTexture;
  private readonly fog: boolean;
  /** How far the daylight reaches in the three lanes, and how far the picture has followed. */
  private readonly fronts: [number, number, number] = [0, 0, 0];
  private readonly shown: [number, number, number] = [Number.NaN, 0, 0];
  /** What the team sees according to the simulation. Practice maps work it out from the watchers instead. */
  private sight: MatchView['sight'] | null = null;
  private sinceLook = 1;

  /** Rock is seen together with the open land in front of it: index of that place, -1 on open land. */
  private readonly before: Int32Array;
  private readonly share: Float32Array;

  constructor(map: MapDef, terrain: Terrain, lamps: readonly { x: number; y: number; power: number }[]) {
    this.cols = Math.round(map.width + MARGIN * 2);
    this.rows = Math.round(map.height + MARGIN * 2);
    this.minX = -this.cols / 2;
    this.minY = -this.rows / 2;
    this.fog = map.fog === true;
    const count = this.cols * this.rows;
    this.data = new Uint8Array(count * 4);
    if (!this.fog) for (let i = 2; i < this.data.length; i += 4) this.data[i] = 255;
    this.seen = new Float32Array(count).fill(this.fog ? 0 : 1);
    this.wanted = new Float32Array(count).fill(this.fog ? 0 : 1);
    for (let i = 0; i < count; i++) {
      const x = this.xOf(i % this.cols);
      const y = this.yOf(Math.floor(i / this.cols));
      let glow = 0;
      for (const lamp of lamps) {
        const share = Math.max(0, 1 - Math.hypot(x - lamp.x, y - lamp.y) / LAMP_REACH);
        glow += share * share * lamp.power;
      }
      this.data[i * 4 + 1] = Math.min(255, glow * 255);
      this.data[i * 4 + 3] = 255;
    }
    this.before = new Int32Array(count).fill(-1);
    this.share = new Float32Array(count);
    if (this.fog && map.carve) this.lean(terrain);
    this.texture = new DataTexture(this.data, this.cols, this.rows, RGBAFormat);
    this.texture.magFilter = this.texture.minFilter = LinearFilter;
    worldLight.uField.value = this.texture;
    // Rows run along +y of the simulation, which is -z of the picture.
    worldLight.uFieldRect.value.set(this.minX, -this.minY, 1 / this.cols, -1 / this.rows);
  }

  private xOf(col: number): number {
    return this.minX + col + 0.5;
  }

  private yOf(row: number): number {
    return this.minY + row + 0.5;
  }

  /** Moves the border everywhere by the same amount, for practice maps. */
  set border(x: number) {
    this.fronts.fill(x);
  }

  /** Daylight from 0 to 1 at a spot. */
  dayAt(x: number, y: number): number {
    return daylight(x, borderAt(this.shown, y));
  }

  follow({ fronts, sight }: MatchView): void {
    for (let lane = 0; lane < 3; lane++) this.fronts[lane] = fronts[lane];
    this.sight = sight;
  }

  /** Lets the border creep toward its place. Returns whether it moved. */
  private creep(dt: number): boolean {
    const { fronts, shown } = this;
    const first = Number.isNaN(shown[0]);
    let moved = first;
    for (let lane = 0; lane < 3; lane++) {
      const next = first ? fronts[lane] : ease(shown[lane], fronts[lane], 0.9, dt);
      if (Math.abs(next - shown[lane]) < 0.004) continue;
      shown[lane] = next;
      moved = true;
    }
    return moved;
  }

  update(dt: number, watchers: Iterable<Watcher>): void {
    const { data, seen, wanted, cols, rows } = this;
    this.sinceLook += dt;
    if (this.fog && this.sinceLook > 0.08) {
      this.sinceLook = 0;
      if (this.sight) this.read(this.sight);
      else this.look(watchers);
    }
    if (this.creep(dt)) {
      for (let row = 0; row < rows; row++) {
        const border = borderAt(this.shown, this.yOf(row));
        for (let col = 0; col < cols; col++) {
          data[(row * cols + col) * 4] = daylight(this.xOf(col), border) * 255;
        }
      }
    }
    const rise = 1 - Math.exp(-dt * 9);
    const fall = 1 - Math.exp(-dt * 3.2);
    for (let i = 0; i < seen.length; i++) {
      const gap = wanted[i] - seen[i];
      if (gap === 0) continue;
      seen[i] += Math.abs(gap) < 0.004 ? gap : gap * (gap > 0 ? rise : fall);
      data[i * 4 + 2] = seen[i] * 255;
    }
    this.texture.needsUpdate = true;
  }

  /** Finds the open land in front of every piece of rock, walking outward from all open places at once. */
  private lean(terrain: Terrain): void {
    const { before, share, cols, rows } = this;
    let edge: number[] = [];
    const steps = new Uint8Array(before.length).fill(255);
    for (let i = 0; i < before.length; i++) {
      if (terrain.depthAt(this.xOf(i % cols), this.yOf(Math.floor(i / cols))) > 0.3) continue;
      steps[i] = 0;
      edge.push(i);
    }
    for (let step = 1; step <= ROCK_SIGHT; step++) {
      const next: number[] = [];
      for (const i of edge) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        for (let y = Math.max(0, row - 1); y <= Math.min(rows - 1, row + 1); y++) {
          for (let x = Math.max(0, col - 1); x <= Math.min(cols - 1, col + 1); x++) {
            const k = y * cols + x;
            if (steps[k] !== 255) continue;
            steps[k] = step;
            before[k] = before[i] < 0 ? i : before[i];
            share[k] = 1 - (step / (ROCK_SIGHT + 1)) ** 2;
            next.push(k);
          }
        }
      }
      edge = next;
    }
  }

  /** Takes over the cells the simulation reported, softened by one step. */
  private read({ cols, rows, bits }: MatchView['sight']): void {
    const { wanted } = this;
    const cell = (this.cols - MARGIN * 2) / cols;
    const at = (col: number, row: number) => {
      const c = Math.min(cols - 1, Math.max(0, col));
      const i = Math.min(rows - 1, Math.max(0, row)) * cols + c;
      return (bits[i >> 3] >> (i & 7)) & 1;
    };
    for (let row = 0; row < this.rows; row++) {
      const v = (row + 0.5 - MARGIN) / cell - 0.5;
      const row0 = Math.floor(v);
      if (row0 < -MARGIN / cell || row0 > rows + MARGIN / cell) continue;
      for (let col = 0; col < this.cols; col++) {
        const u = (col + 0.5 - MARGIN) / cell - 0.5;
        const col0 = Math.floor(u);
        const s = u - col0;
        const t = v - row0;
        const low = at(col0, row0) * (1 - s) + at(col0 + 1, row0) * s;
        const high = at(col0, row0 + 1) * (1 - s) + at(col0 + 1, row0 + 1) * s;
        wanted[row * this.cols + col] = low + (high - low) * t;
      }
    }
    const { before, share } = this;
    for (let i = 0; i < before.length; i++) {
      if (before[i] >= 0) wanted[i] = Math.max(wanted[i], wanted[before[i]] * share[i]);
    }
  }

  private look(watchers: Iterable<Watcher>): void {
    const { wanted, cols, rows } = this;
    wanted.fill(0);
    for (const { x, y, sight } of watchers) {
      const col0 = Math.max(0, Math.floor(x - sight - this.minX));
      const col1 = Math.min(cols - 1, Math.ceil(x + sight - this.minX));
      const row0 = Math.max(0, Math.floor(y - sight - this.minY));
      const row1 = Math.min(rows - 1, Math.ceil(y + sight - this.minY));
      for (let row = row0; row <= row1; row++) {
        const dy = this.yOf(row) - y;
        for (let col = col0; col <= col1; col++) {
          const dx = this.xOf(col) - x;
          const share = (sight + SOFT * 0.5 - Math.sqrt(dx * dx + dy * dy)) / SOFT;
          const i = row * cols + col;
          if (share > wanted[i]) wanted[i] = Math.min(1, share);
        }
      }
    }
  }

  dispose(): void {
    this.texture.dispose();
  }
}
