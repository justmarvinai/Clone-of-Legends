import type { Obstacle, Scenery } from '../../../sim/core/mapdef.ts';
import { structures } from './layout.ts';

/** Towers, Beacons and Daywells stand in the way, fallen or not. */
const BASE: Record<string, number> = { tower: 1.35, beacon: 1.2, daywell: 2.9 };
const CORNERS = 10;

function ring(x: number, y: number, radius: number): number[] {
  return Array.from({ length: CORNERS }, (_, i) => (i / CORNERS) * Math.PI * 2).flatMap((angle) => [
    x + Math.cos(angle) * radius,
    y + Math.sin(angle) * radius,
  ]);
}

export const solids: readonly Obstacle[] = structures.map(({ def, x, y }) => ({
  points: ring(x, y, BASE[def.split('.')[0]]),
  height: 3,
  style: 'rock',
}));

export const scenery: readonly Scenery[] = [];
