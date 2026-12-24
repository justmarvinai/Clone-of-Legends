import { DAWN, DUSK } from '../../sim/core/constants.ts';
import type { MapDef, Obstacle } from '../../sim/core/mapdef.ts';

function box(x: number, y: number, width: number, depth: number, turn = 0, height = 2.6): Obstacle {
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const points: number[] = [];
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const px = (sx * width) / 2;
    const py = (sy * depth) / 2;
    points.push(x + px * cos - py * sin, y + px * sin + py * cos);
  }
  return { points, height, style: 'wall' };
}

/** Uneven boulder. The same seed always gives the same outline. */
function boulder(x: number, y: number, size: number, seed: number, height = 2.2): Obstacle {
  const points: number[] = [];
  const corners = 8;
  for (let i = 0; i < corners; i++) {
    const angle = (i / corners) * Math.PI * 2;
    const wobble = 0.82 + 0.18 * Math.sin(seed * 12.9 + i * 2.4);
    points.push(x + Math.cos(angle) * size * wobble, y + Math.sin(angle) * size * wobble);
  }
  return { points, height, style: 'rock' };
}

/** Curved wall from `from` to `to` (radians) around a centre. */
function arc(x: number, y: number, radius: number, thickness: number, from: number, to: number): Obstacle {
  const points: number[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps;
    points.push(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
  }
  for (let i = steps; i >= 0; i--) {
    const a = from + ((to - from) * i) / steps;
    points.push(x + Math.cos(a) * (radius + thickness), y + Math.sin(a) * (radius + thickness));
  }
  return { points, height: 2, style: 'wall' };
}

const pip = 'straw.pip';

/** Training ground: a walled farmyard on the Seam, dawn in the west, dusk in the east. */
export const yard: MapDef = {
  id: 'yard',
  width: 96,
  height: 64,
  start: { x: -20, y: 0 },
  obstacles: [
    // Thin fence west of the start: Recoil and Blink cross it.
    box(-30, 4, 1, 14),
    // Practice corridor in the north-west with two offset gaps.
    box(-24, 18, 16, 1.2),
    box(-12, 22, 1.2, 9),
    box(-34, 24, 1.2, 8),
    // Curved walls around the central plaza, on opposite quarters.
    arc(2, 0, 11, 1.3, Math.PI * 0.58, Math.PI * 0.92),
    arc(2, 0, 11, 1.3, Math.PI * 1.58, Math.PI * 1.92),
    // Barn in the south-west.
    { ...box(-30, -20, 9, 6, 0.2, 4.5), style: 'hut' },
    // Boulders.
    boulder(-14, -13, 1.7, 1),
    boulder(-10, -17, 1.2, 2, 1.6),
    boulder(8, 17, 2.1, 3),
    boulder(22, 12, 1.5, 4),
    boulder(18, -14, 1.8, 5),
    boulder(36, -4, 2.2, 6, 2.8),
    boulder(-41, -6, 2.4, 7, 2.8),
    boulder(-38, 13, 1.6, 8),
  ],
  spawns: [
    // Damage and range, right in front of the start.
    { def: 'straw.post', team: DUSK, x: -12, y: 3, facing: Math.PI },
    { def: 'straw.post', team: DUSK, x: -8, y: -1, facing: Math.PI },
    // Last hits and piercing.
    { def: pip, team: DUSK, x: 2, y: 2, facing: Math.PI },
    { def: pip, team: DUSK, x: 3.6, y: 0.8, facing: Math.PI },
    { def: pip, team: DUSK, x: 3.6, y: -0.8, facing: Math.PI },
    { def: pip, team: DUSK, x: 2, y: -2, facing: Math.PI },
    { def: pip, team: DUSK, x: 5.4, y: 0, facing: Math.PI },
    // Moving target in the south.
    { def: 'straw.runner', team: DUSK, x: -18, y: -9, patrol: [-2, -9] },
    // Chaser in the east, with room to kite.
    { def: 'straw.brute', team: DUSK, x: 26, y: -2, facing: Math.PI },
    // Shooters in the north-east.
    { def: 'straw.sentry', team: DUSK, x: 30, y: 20, facing: Math.PI },
    { def: 'straw.sentry', team: DUSK, x: 38, y: 14, facing: Math.PI },
  ],
};

export const PLAYER_SPAWN = { def: 'juno', team: DAWN, x: yard.start.x, y: yard.start.y } as const;
