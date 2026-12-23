import { DataTexture, LinearFilter, RGBAFormat } from 'three';
import type { MapDef } from '../../../sim/core/mapdef.ts';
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

export interface Watcher {
  x: number;
  y: number;
  sight: number;
}

/** Wavy line where the light changes. The ground, the plants and every figure read it from the same texture. */
function borderAt(y: number): number {
  return Math.sin(y * 0.085) * 4.2 + Math.sin(y * 0.21 + 1.3) * 1.6;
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
  /** Where the light changes, in units from the middle of the map. */
  border = 0;
  private shownBorder = Number.NaN;
  private sinceLook = 1;

  constructor(map: MapDef, lamps: readonly { x: number; y: number; power: number }[]) {
    this.cols = Math.round(map.width + MARGIN * 2);
    this.rows = Math.round(map.height + MARGIN * 2);
    this.minX = -this.cols / 2;
    this.minY = -this.rows / 2;
    this.fog = map.fog === true;
    const count = this.cols * this.rows;
    this.data = new Uint8Array(count * 4);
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

  /** Daylight from 0 to 1 at a spot. */
  dayAt(x: number, y: number): number {
    const t = Math.min(1, Math.max(0, 0.5 - (x - this.shownBorder - borderAt(y)) / DUSK_WIDTH));
    return t * t * (3 - 2 * t);
  }

  /** Placeholder until the field reads the match. */
  follow(view: MatchView): void {
    this.border = view.fronts[1];
  }

  update(dt: number, watchers: Iterable<Watcher>): void {
    const { data, seen, wanted, cols } = this;
    this.sinceLook += dt;
    if (this.fog && this.sinceLook > 0.08) {
      this.sinceLook = 0;
      this.look(watchers);
    }
    const next = Number.isNaN(this.shownBorder) ? this.border : ease(this.shownBorder, this.border, 2.2, dt);
    const moved = !(Math.abs(next - this.shownBorder) < 0.01);
    if (moved) this.shownBorder = next;
    const rise = 1 - Math.exp(-dt * 9);
    const fall = 1 - Math.exp(-dt * 3.2);
    for (let i = 0; i < seen.length; i++) {
      const gap = wanted[i] - seen[i];
      if (gap !== 0) seen[i] += Math.abs(gap) < 0.004 ? gap : gap * (gap > 0 ? rise : fall);
      data[i * 4 + 2] = seen[i] * 255;
      if (moved) data[i * 4] = this.dayAt(this.xOf(i % cols), this.yOf(Math.floor(i / cols))) * 255;
    }
    this.texture.needsUpdate = true;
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
