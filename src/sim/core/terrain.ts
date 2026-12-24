import type { Carve, MapDef } from './mapdef.ts';
import { hypot, segmentDistance } from './math.ts';

/** Points per unit of the depth table. */
export const TERRAIN_STEP = 0.5;
/** Strips melt into each other over this distance, which rounds the corners between them. */
const BLEND = 3;
/** How far the edges of the land wander. */
const ROUGHNESS = 1.5;
const FAR = 40;

/** Repeatable noise from 0 to 1. */
export function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const low = lattice(ix, iy) * (1 - u) + lattice(ix + 1, iy) * u;
  const high = lattice(ix, iy + 1) * (1 - u) + lattice(ix + 1, iy + 1) * u;
  return low * (1 - v) + high * v;
}

function lattice(a: number, b: number): number {
  let h = Math.imul(a, 374761393) + Math.imul(b, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Distance to the line of a strip or patch, minus half its width: negative inside. */
export function stripDistance({ points, width }: Carve, x: number, y: number): number {
  let best = Infinity;
  if (points.length === 2) best = hypot(x - points[0], y - points[1]);
  for (let i = 0; i + 3 < points.length; i += 2) {
    best = Math.min(best, segmentDistance(x, y, points[i], points[i + 1], points[i + 2], points[i + 3]));
  }
  return best - width / 2;
}

/**
 * Where rock begins. For every point of a grid it knows the distance to the edge of the open land:
 * negative on open land, positive inside the rock. Collision and picture are both made from it.
 */
export class Terrain {
  readonly cols: number;
  readonly rows: number;
  readonly minX: number;
  readonly minY: number;
  readonly depth: Float32Array;

  constructor(map: MapDef, margin = 0) {
    this.cols = Math.round((map.width + margin * 2) / TERRAIN_STEP) + 1;
    this.rows = Math.round((map.height + margin * 2) / TERRAIN_STEP) + 1;
    this.minX = -map.width / 2 - margin;
    this.minY = -map.height / 2 - margin;
    this.depth = new Float32Array(this.cols * this.rows).fill(map.carve ? FAR : -FAR);
    for (const carve of map.carve ?? []) this.cut(carve);
    if (map.carve) {
      this.balance();
      this.roughen();
    }
  }

  private cut(carve: Carve): void {
    const reach = carve.width / 2 + FAR * 0.4;
    const xs = carve.points.filter((_, i) => i % 2 === 0);
    const ys = carve.points.filter((_, i) => i % 2 === 1);
    const col0 = Math.max(0, Math.floor((Math.min(...xs) - reach - this.minX) / TERRAIN_STEP));
    const col1 = Math.min(this.cols - 1, Math.ceil((Math.max(...xs) + reach - this.minX) / TERRAIN_STEP));
    const row0 = Math.max(0, Math.floor((Math.min(...ys) - reach - this.minY) / TERRAIN_STEP));
    const row1 = Math.min(this.rows - 1, Math.ceil((Math.max(...ys) + reach - this.minY) / TERRAIN_STEP));
    for (let row = row0; row <= row1; row++) {
      for (let col = col0; col <= col1; col++) {
        const i = row * this.cols + col;
        const next = stripDistance(carve, this.minX + col * TERRAIN_STEP, this.minY + row * TERRAIN_STEP);
        this.depth[i] = blend(this.depth[i], next);
      }
    }
  }

  /** Both halves of the map are the same land turned around, down to the last digit. */
  private balance(): void {
    const { depth } = this;
    for (let i = 0, j = depth.length - 1; i < j; i++, j--) depth[i] = depth[j] = (depth[i] + depth[j]) / 2;
  }

  private roughen(): void {
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const i = row * this.cols + col;
        const depth = this.depth[i];
        if (depth > 8 || depth < -6) continue;
        const x = this.minX + col * TERRAIN_STEP;
        const y = this.minY + row * TERRAIN_STEP;
        this.depth[i] = depth + (wander(x, y) + wander(-x, -y) - 1) * ROUGHNESS;
      }
    }
  }

  /** Distance to the edge at any place, positive inside the rock. */
  depthAt(x: number, y: number): number {
    const u = Math.min(this.cols - 1.001, Math.max(0, (x - this.minX) / TERRAIN_STEP));
    const v = Math.min(this.rows - 1.001, Math.max(0, (y - this.minY) / TERRAIN_STEP));
    const col = Math.floor(u);
    const row = Math.floor(v);
    const i = row * this.cols + col;
    const { depth, cols } = this;
    const low = depth[i] + (depth[i + 1] - depth[i]) * (u - col);
    const high = depth[i + cols] + (depth[i + cols + 1] - depth[i + cols]) * (u - col);
    return low + (high - low) * (v - row);
  }
}

function wander(x: number, y: number): number {
  return valueNoise(x * 0.31 + 40, y * 0.31) * 0.65 + valueNoise(x * 0.83, y * 0.83 + 70) * 0.35;
}

/** Smaller of two distances with a soft transition. */
function blend(a: number, b: number): number {
  const h = Math.max(BLEND - Math.abs(a - b), 0) / BLEND;
  return Math.min(a, b) - h * h * BLEND * 0.25;
}
