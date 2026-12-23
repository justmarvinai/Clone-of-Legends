import { DataTexture, LinearFilter, RedFormat, RGBAFormat } from 'three';
import type { Carve, MapDef } from '../../../sim/core/mapdef.ts';
import { pointInPolygon, segmentDistance } from '../../../sim/core/math.ts';
import { stripDistance, type Terrain, valueNoise } from '../../../sim/core/terrain.ts';
import { MARGIN } from './field.ts';

/** Texels per unit. */
const DETAIL = 3;
export const PLAZA_RADIUS = 11;
/** Distances are not followed further than this. */
const FAR = 14;

export const noise = valueNoise;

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

/** Distance to a set of strips, negative inside. Known once per unit and blended in between. */
class Distances {
  private readonly cols: number;
  private readonly values: Float32Array;
  private readonly minX: number;
  private readonly minY: number;

  constructor(map: MapDef, strips: readonly Carve[]) {
    this.minX = -map.width / 2 - MARGIN;
    this.minY = -map.height / 2 - MARGIN;
    this.cols = Math.round(map.width + MARGIN * 2) + 2;
    const rows = Math.round(map.height + MARGIN * 2) + 2;
    this.values = new Float32Array(this.cols * rows).fill(FAR);
    for (const strip of strips) {
      const xs = strip.points.filter((_, i) => i % 2 === 0);
      const ys = strip.points.filter((_, i) => i % 2 === 1);
      const reach = strip.width / 2 + FAR;
      const col0 = Math.max(0, Math.floor(Math.min(...xs) - reach - this.minX));
      const col1 = Math.min(this.cols - 1, Math.ceil(Math.max(...xs) + reach - this.minX));
      const row0 = Math.max(0, Math.floor(Math.min(...ys) - reach - this.minY));
      const row1 = Math.min(rows - 1, Math.ceil(Math.max(...ys) + reach - this.minY));
      for (let row = row0; row <= row1; row++) {
        for (let col = col0; col <= col1; col++) {
          const i = row * this.cols + col;
          this.values[i] = Math.min(this.values[i], stripDistance(strip, this.minX + col, this.minY + row));
        }
      }
    }
  }

  at(x: number, y: number): number {
    const { values, cols } = this;
    const u = x - this.minX;
    const v = y - this.minY;
    const col = Math.floor(u);
    const i = Math.floor(v) * cols + col;
    const low = values[i] + (values[i + 1] - values[i]) * (u - col);
    const high = values[i + cols] + (values[i + cols + 1] - values[i + cols]) * (u - col);
    return low + (high - low) * (v - Math.floor(v));
  }
}

/** What lies where, as strips of land. */
interface Plan {
  /** Trodden earth. */
  earth: Carve[];
  paving: Carve[];
  /** Bed of the dry river. */
  clay: Carve[];
}

const strip = (width: number, ...points: number[]): Carve => ({ points, width });

function planOf(map: MapDef): Plan {
  const towers = map.spawns.filter(({ def }) => /^(tower|beacon|daywell)/.test(def));
  const earth = [
    ...(map.lanes ?? []).map((points) => ({ points, width: 7.6 })),
    ...towers.map(({ x, y }) => strip(9.6, x, y)),
    strip((PLAZA_RADIUS + 3) * 2, 0, 0),
  ];
  const paving = [strip((PLAZA_RADIUS + 1.4) * 2, 0, 0)];
  const clay = map.seam ? [{ points: map.seam, width: 8.6 }] : [];
  const { match } = map;
  if (match) {
    // Paths of the jungle are narrow and less trodden than the lanes.
    for (const { points, width } of map.carve ?? []) {
      if (points.length === 2 && width < 15) earth.push({ points, width: width * 0.62 });
      else if (width < 8) earth.push({ points, width: width * 0.3 });
    }
    for (const { x, y } of match.hollows) clay.push(strip(16, x, y));
    for (const { x, y } of match.watchposts) paving.push(strip(7, x, y));
    for (const { x } of match.hearths) {
      const inward = -Math.sign(x);
      paving.push(strip(17, x, 0), strip(15, x, 0, x + inward * 20, 0), strip(19, x + inward * 12.6, 0));
    }
    // Roads from the Daywell out of the three gates.
    for (const points of map.lanes ?? []) {
      const end = points.length;
      paving.push(strip(7.4, ...points.slice(0, 6)), strip(7.4, ...points.slice(end - 6)));
    }
    for (const { x, y, tier = 0 } of towers) if (tier > 0) paving.push(strip(tier > 1 ? 8.4 : 6.4, x, y));
  }
  return { earth, paving, clay };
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
  /** Shallow water, one texel per unit. Null on dry maps. */
  readonly water: DataTexture | null;
  private readonly pools: Distances | null;
  private readonly minX: number;
  private readonly minY: number;

  constructor(map: MapDef, terrain: Terrain) {
    this.minX = -map.width / 2 - MARGIN;
    this.minY = -map.height / 2 - MARGIN;
    this.cols = Math.round((map.width + MARGIN * 2) * DETAIL);
    this.rows = Math.round((map.height + MARGIN * 2) * DETAIL);
    this.data = new Uint8Array(this.cols * this.rows * 4);
    this.pools = map.water ? new Distances(map, map.water) : null;
    this.paint(map, terrain);
    for (const { points } of map.obstacles) this.shade(points);
    this.texture = new DataTexture(this.data, this.cols, this.rows, RGBAFormat);
    this.texture.magFilter = this.texture.minFilter = LinearFilter;
    this.texture.needsUpdate = true;
    this.water = this.pools ? this.fill(map, terrain, this.pools) : null;
  }

  private paint(map: MapDef, terrain: Terrain): void {
    const { data, cols, rows } = this;
    const plan = planOf(map);
    const earthAt = new Distances(map, plan.earth);
    const pavingAt = new Distances(map, plan.paving);
    const clayAt = new Distances(map, plan.clay);
    for (let row = 0; row < rows; row++) {
      const y = this.minY + (row + 0.5) / DETAIL;
      for (let col = 0; col < cols; col++) {
        const x = this.minX + (col + 0.5) / DETAIL;
        const depth = terrain.depthAt(x, y);
        const i = (row * cols + col) * 4;
        // Light: dark at the foot of the rock, bright in the open.
        data[i + 3] = 255 * (0.4 + 0.6 * smooth(0.3, -2.6, depth));
        if (depth > 3) continue;
        const rough = (noise(x * 0.55, y * 0.55) - 0.5) * 2.6 + (noise(x * 1.7, y * 1.7) - 0.5) * 1.1;
        const open = smooth(0.4, -1.4, depth + rough * 0.3);
        let earth = 1 - smooth(-1.4, 1.4, earthAt.at(x, y) + rough);
        // Bare spots in the meadow.
        earth = Math.max(earth, smooth(0.7, 0.86, noise(x * 0.19 + 9, y * 0.19)) * 0.8);
        const paving = 1 - smooth(-1.4, 2.4, pavingAt.at(x, y) + rough * 0.8);
        const outside = smooth(PLAZA_RADIUS - 1, PLAZA_RADIUS + 2, Math.hypot(x, y));
        const clay = (1 - smooth(-1.3, 1.3, clayAt.at(x, y) + rough * 0.8)) * outside;
        // Nothing gets trodden down right next to a wall, so grass grows there.
        data[i] = earth * open * 255;
        data[i + 1] = paving * smooth(0.6, -0.4, depth) * 255;
        data[i + 2] = clay * smooth(0.4, -1, depth + rough * 0.4) * 255;
      }
    }
  }

  private fill(map: MapDef, terrain: Terrain, pools: Distances): DataTexture {
    const cols = Math.round(map.width + MARGIN * 2);
    const rows = Math.round(map.height + MARGIN * 2);
    const data = new Uint8Array(cols * rows);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = this.minX + col + 0.5;
        const y = this.minY + row + 0.5;
        const level = smooth(1.1, -1.7, pools.at(x, y)) * smooth(0.8, -0.2, terrain.depthAt(x, y));
        data[row * cols + col] = level * 255;
      }
    }
    const texture = new DataTexture(data, cols, rows, RedFormat);
    texture.magFilter = texture.minFilter = LinearFilter;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    return texture;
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
        // Grass grows at the foot of everything that stands.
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

  /** Distance to the closest pool, negative inside. */
  waterAt(x: number, y: number): number {
    return this.pools ? this.pools.at(x, y) : FAR;
  }

  dispose(): void {
    this.texture.dispose();
    this.water?.dispose();
  }
}
