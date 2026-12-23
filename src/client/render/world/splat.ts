import { DataTexture, LinearFilter, RGBAFormat } from 'three';
import type { MapDef } from '../../../sim/core/mapdef.ts';
import { pointInPolygon, segmentDistance } from '../../../sim/core/math.ts';
import { MARGIN } from './field.ts';

/** Texels per unit. */
const DETAIL = 3;
export const PLAZA_RADIUS = 11;

/** Repeatable noise from 0 to 1. */
export function noise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const at = (a: number, b: number) => {
    let h = Math.imul(a, 374761393) + Math.imul(b, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const low = at(ix, iy) * (1 - u) + at(ix + 1, iy) * u;
  const high = at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u;
  return low * (1 - v) + high * v;
}

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

function lineDistance(points: readonly number[], x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i + 3 < points.length; i += 2) {
    best = Math.min(best, segmentDistance(x, y, points[i], points[i + 1], points[i + 2], points[i + 3]));
  }
  return best;
}

/**
 * Says which ground lies where: red is trodden earth, green is paving, blue is dry clay, the rest is meadow.
 * Alpha is light that reaches the ground, darker next to walls and trunks.
 */
export class Splat {
  readonly cols: number;
  readonly rows: number;
  readonly data: Uint8Array;
  readonly texture: DataTexture;
  private readonly minX: number;
  private readonly minY: number;

  constructor(map: MapDef) {
    this.minX = -map.width / 2 - MARGIN;
    this.minY = -map.height / 2 - MARGIN;
    this.cols = Math.round((map.width + MARGIN * 2) * DETAIL);
    this.rows = Math.round((map.height + MARGIN * 2) * DETAIL);
    this.data = new Uint8Array(this.cols * this.rows * 4);
    this.paint(map);
    for (const { points } of map.obstacles) this.shade(points);
    this.texture = new DataTexture(this.data, this.cols, this.rows, RGBAFormat);
    this.texture.magFilter = this.texture.minFilter = LinearFilter;
    this.texture.needsUpdate = true;
  }

  private paint(map: MapDef): void {
    const { data, cols, rows } = this;
    const lanes = map.lanes ?? [];
    const seam = map.seam ?? [];
    const yards = map.spawns.filter(({ def }) => def.startsWith('tower'));
    for (let row = 0; row < rows; row++) {
      const y = this.minY + (row + 0.5) / DETAIL;
      for (let col = 0; col < cols; col++) {
        const x = this.minX + (col + 0.5) / DETAIL;
        const rough = (noise(x * 0.55, y * 0.55) - 0.5) * 2.6 + (noise(x * 1.7, y * 1.7) - 0.5) * 1.1;
        const center = Math.hypot(x, y);
        let earth = 1 - smooth(2.4, 5.2, Math.min(...lanes.map((lane) => lineDistance(lane, x, y))) + rough);
        for (const { x: tx, y: ty } of yards) {
          earth = Math.max(earth, 1 - smooth(3.2, 6.4, Math.hypot(x - tx, y - ty) + rough));
        }
        earth = Math.max(earth, 1 - smooth(PLAZA_RADIUS + 1, PLAZA_RADIUS + 5, center + rough));
        // Bare spots in the meadow.
        earth = Math.max(earth, smooth(0.7, 0.86, noise(x * 0.19 + 9, y * 0.19)) * 0.8);
        const paving = 1 - smooth(PLAZA_RADIUS - 0.4, PLAZA_RADIUS + 3.4, center + rough * 0.8);
        const outside = smooth(PLAZA_RADIUS - 1, PLAZA_RADIUS + 2, center);
        const clay = (1 - smooth(3, 5.6, lineDistance(seam, x, y) + rough * 0.8)) * outside;
        const i = (row * cols + col) * 4;
        data[i] = earth * 255;
        data[i + 1] = paving * 255;
        data[i + 2] = clay * 255;
        data[i + 3] = 255;
      }
    }
  }

  private shade(points: readonly number[]): void {
    const reach = 2.4;
    const xs = points.filter((_, i) => i % 2 === 0);
    const ys = points.filter((_, i) => i % 2 === 1);
    const col0 = Math.max(0, this.colOf(Math.min(...xs) - reach));
    const col1 = Math.min(this.cols - 1, this.colOf(Math.max(...xs) + reach));
    const row0 = Math.max(0, this.rowOf(Math.min(...ys) - reach));
    const row1 = Math.min(this.rows - 1, this.rowOf(Math.max(...ys) + reach));
    const outline = [...points, points[0], points[1]];
    for (let row = row0; row <= row1; row++) {
      for (let col = col0; col <= col1; col++) {
        const x = this.minX + (col + 0.5) / DETAIL;
        const y = this.minY + (row + 0.5) / DETAIL;
        const gap = pointInPolygon(x, y, points) ? 0 : lineDistance(outline, x, y);
        const light = 0.36 + 0.64 * smooth(0, reach, gap + 0.3);
        const i = (row * this.cols + col) * 4;
        this.data[i + 3] = Math.min(this.data[i + 3], light * 255);
        // Nothing gets trodden down right next to a wall, so grass grows there.
        this.data[i] *= smooth(-0.4, 1.4, gap);
      }
    }
  }

  private colOf(x: number): number {
    return Math.floor((x - this.minX) * DETAIL);
  }

  private rowOf(y: number): number {
    return Math.floor((y - this.minY) * DETAIL);
  }

  /** How much meadow there is at a spot, 0 to 1. */
  meadowAt(x: number, y: number): number {
    const col = Math.min(this.cols - 1, Math.max(0, this.colOf(x)));
    const row = Math.min(this.rows - 1, Math.max(0, this.rowOf(y)));
    const i = (row * this.cols + col) * 4;
    return 1 - Math.max(this.data[i], this.data[i + 1], this.data[i + 2]) / 255;
  }
}
