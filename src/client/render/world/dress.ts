import type { MapDef, Scenery } from '../../../sim/core/mapdef.ts';
import { valueNoise } from '../../../sim/core/terrain.ts';
import { MARGIN } from './field.ts';
import type { Land } from './land.ts';

/** Side of the squares in which at most one tree or rock grows. */
const TREE_CELL = 3.6;
const ROCK_CELL = 2.6;
/** A tree hides this much land behind it, seen from the camera. */
const TREE_SHADE = 4.6;

/** Repeatable random number for a square. */
function dice(col: number, row: number, salt: number): number {
  let h = Math.imul(col + 911, 374761393) ^ Math.imul(row + 577, 668265263) ^ Math.imul(salt, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

type Visit = (x: number, y: number, roll: (salt: number) => number) => void;

function spread(map: MapDef, cell: number, visit: Visit): void {
  const cols = Math.ceil((map.width / 2 + MARGIN * 0.8) / cell);
  const rows = Math.ceil((map.height / 2 + MARGIN * 0.8) / cell);
  for (let row = -rows; row <= rows; row++) {
    for (let col = -cols; col <= cols; col++) {
      const roll = (salt: number) => dice(col, row, salt);
      visit((col + roll(1) * 0.9 - 0.45) * cell, (row + roll(2) * 0.9 - 0.45) * cell, roll);
    }
  }
}

/**
 * Trees and boulders on the rock. They only stand where nobody can walk, so they need no collision,
 * and never where they would hide a path from the camera.
 */
export function dressRocks(map: MapDef, land: Land): Scenery[] {
  if (!land.hasRock) return [];
  const { terrain } = land;
  const pieces: Scenery[] = [];
  const hearths = map.match?.hearths ?? [];
  const inBase = (x: number, y: number) =>
    hearths.some((hearth) => Math.hypot(x - hearth.x * 0.93, y - hearth.y) < 25);

  /** The first open land toward the top of the screen is at least this far away. */
  const hides = (x: number, y: number, reach: number) => {
    for (let ahead = 1; ahead <= reach; ahead += 0.8) {
      for (const side of [-1.4, 0, 1.4]) if (terrain.depthAt(x + side, y + ahead) < -0.3) return true;
    }
    return false;
  };

  spread(map, TREE_CELL, (x, y, roll) => {
    const depth = terrain.depthAt(x, y);
    if (depth < 1.9 || inBase(x, y) || land.onSlide(x, y, 1.6)) return;
    // Groves with clearings between them.
    const grove = valueNoise(x * 0.075 + 60, y * 0.075);
    if (roll(3) > 0.2 + grove * 0.95) return;
    const side = x < (roll(4) - 0.5) * 14 ? 'dawn' : 'dusk';
    let scale = 0.8 + roll(5) * 0.45;
    const shade = TREE_SHADE * scale;
    if (hides(x, y, shade)) {
      if (hides(x, y, shade * 0.62)) return;
      scale *= 0.62;
    }
    const piece = roll(6) < 0.05 && depth > 3 ? 'dead_tree' : `tree_${side}_${roll(7) < 0.5 ? 1 : 2}`;
    pieces.push({ piece, x, y, turn: roll(8) * 6.28, scale, height: land.heightAt(x, y) - 0.12 });
  });

  spread(map, ROCK_CELL, (x, y, roll) => {
    const depth = terrain.depthAt(x, y);
    if (depth < 0.45 || depth > 3.2 || inBase(x, y) || land.onSlide(x, y, 0.3)) return;
    if (roll(3) > 0.34) return;
    const size = 0.45 + roll(4) ** 2 * 0.95;
    // Boulders at the foot must not reach into the way.
    const scale = Math.min(size, 0.35 + depth * 0.62);
    pieces.push({
      piece: `rock_${1 + Math.floor(roll(5) * 3)}`,
      x,
      y,
      turn: roll(6) * 6.28,
      scale,
      height: Math.max(0, land.heightAt(x, y) - 0.35 * scale),
    });
  });
  return pieces;
}

/** Files the dressing of a map can need. */
export const DRESS_ASSETS = [
  'tree_dawn_1',
  'tree_dawn_2',
  'tree_dusk_1',
  'tree_dusk_2',
  'dead_tree',
  'rock_1',
  'rock_2',
  'rock_3',
];
