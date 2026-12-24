import type { MapDef } from '../../../sim/core/mapdef.ts';
import { segmentDistance } from '../../../sim/core/math.ts';
import { TERRAIN_STEP, Terrain, valueNoise } from '../../../sim/core/terrain.ts';
import { MARGIN } from './field.ts';

/**
 * Steps of the cliffs: how deep inside the rock a level begins and how high it is there.
 * Points of the mesh move onto these lines, so ledges stay sharp although the mesh is coarse.
 */
const STEPS: readonly (readonly [depth: number, height: number])[] = [
  [0, 0],
  [0.55, 1.35],
  [1.2, 1.6],
  [1.75, 2.75],
  [2.5, 3.05],
];
const LAST = STEPS[STEPS.length - 1];
/** A point is pulled onto a step line from this far away. */
const PULL = 0.34;
/** Around the bases the rock stays low, there the ramparts stand on top of it. */
const BASE_REACH = 34;

/** Half width of the way down a ledge, and height of its lip. */
const SLIDE = 2.6;
const LIP = 0.85;

/** The round floor of a Hearth, see tools/forge/assets/hearths.py. */
export const HEARTH_RADIUS = 6;
export const HEARTH_HEIGHT = 0.24;

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** The shape of the land: flat where units walk, layered rock everywhere else. Made from the same table as the collision. */
export class Land {
  readonly terrain: Terrain;
  private readonly map: MapDef;

  constructor(map: MapDef) {
    this.map = map;
    this.terrain = new Terrain(map, MARGIN);
  }

  /** Whether there is any rock at all. Small practice maps are flat. */
  get hasRock(): boolean {
    return this.map.carve !== undefined;
  }

  /** Direction into the rock and how clearly it points there. */
  slope(x: number, y: number, out: { x: number; y: number }): void {
    const { terrain } = this;
    const step = TERRAIN_STEP;
    out.x = (terrain.depthAt(x + step, y) - terrain.depthAt(x - step, y)) / (2 * step);
    out.y = (terrain.depthAt(x, y + step) - terrain.depthAt(x, y - step)) / (2 * step);
  }

  /** Factor for the height of the rock. Walls that would hide a path from the camera stay lower. */
  private relief(x: number, y: number, facing: number): number {
    const wide = 0.72 + 0.62 * valueNoise(x * 0.085 + 7, y * 0.085 + 3);
    let factor = wide * (1 + 0.26 * Math.max(-1, Math.min(1, facing)));
    for (const { x: hx, y: hy } of this.map.match?.hearths ?? []) {
      const near = smooth(BASE_REACH, BASE_REACH - 9, Math.hypot(x - hx * 0.93, y - hy));
      factor *= 1 - 0.62 * near;
    }
    return factor;
  }

  /** Height of the rock for a depth, before ledges are cut in. */
  private profile(depth: number): number {
    if (depth <= 0) return 0;
    for (let i = 1; i < STEPS.length; i++) {
      const [to, high] = STEPS[i];
      if (depth > to) continue;
      const [from, low] = STEPS[i - 1];
      return low + ((high - low) * (depth - from)) / (to - from);
    }
    return LAST[1] + 1.1 * smooth(LAST[0], 9, depth);
  }

  /** Whether a place lies on the way down a ledge, or so close beside it. */
  onSlide(x: number, y: number, beside: number): boolean {
    const { ledges = [] } = this.map;
    return ledges.some(
      ({ from, to }) => segmentDistance(x, y, from[0], from[1], to[0], to[1]) < SLIDE + beside,
    );
  }

  /** Way down at a ledge: rises toward the edge and breaks off. `share` is 1 in its middle and 0 away from it. */
  private slide(x: number, y: number): void {
    way.share = 0;
    for (const { from, to } of this.map.ledges ?? []) {
      const off = segmentDistance(x, y, from[0], from[1], to[0], to[1]);
      if (off > SLIDE + 1.4) continue;
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const along = ((x - from[0]) * (to[0] - from[0]) + (y - from[1]) * (to[1] - from[1])) / length ** 2;
      way.height = LIP * smooth(0.02, 0.6, along) * (1 - smooth(0.66, 0.74, along));
      way.share = 1 - smooth(SLIDE, SLIDE + 1.4, off);
      return;
    }
  }

  /** Height of the rock at a place. `depth` and `facing` are known while the mesh is built. */
  height(x: number, y: number, depth: number, facing: number): number {
    let height = this.profile(depth) * this.relief(x, y, facing);
    if (depth > 1) height += (valueNoise(x * 0.4 + 19, y * 0.4) - 0.5) * 0.5 * smooth(1, 3, depth);
    if (depth <= 0) return height;
    this.slide(x, y);
    return height + (way.height - height) * way.share;
  }

  /** Height of the ground under the feet of a unit: 0 except on a Hearth and on the lip of a ledge. */
  floorAt(x: number, y: number): number {
    for (const hearth of this.map.match?.hearths ?? []) {
      const gap = Math.hypot(x - hearth.x, y - hearth.y);
      if (gap < HEARTH_RADIUS + 0.4)
        return HEARTH_HEIGHT * smooth(HEARTH_RADIUS + 0.4, HEARTH_RADIUS - 0.2, gap);
    }
    return this.terrain.depthAt(x, y) > 0 && this.map.ledges ? this.heightAt(x, y) : 0;
  }

  heightAt(x: number, y: number): number {
    const depth = this.terrain.depthAt(x, y);
    if (depth <= 0) return 0;
    this.slope(x, y, slope);
    return this.height(x, y, depth, slope.y);
  }

  /** Moves a point of the mesh onto the closest step line. Returns the depth it has afterwards. */
  settle(point: { x: number; y: number }, depth: number): number {
    if (depth < -PULL || depth > LAST[0] + PULL) return depth;
    let best = PULL;
    let wanted = depth;
    for (const [level] of STEPS) {
      const gap = Math.abs(depth - level);
      if (gap >= best) continue;
      best = gap;
      wanted = level;
    }
    if (wanted === depth) return depth;
    this.slope(point.x, point.y, slope);
    const steep = slope.x * slope.x + slope.y * slope.y;
    if (steep < 0.25) return depth;
    point.x += (slope.x * (wanted - depth)) / steep;
    point.y += (slope.y * (wanted - depth)) / steep;
    return wanted;
  }
}

const slope = { x: 0, y: 0 };
const way = { height: 0, share: 0 };
