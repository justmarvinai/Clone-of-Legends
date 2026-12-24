import type { Carve, Obstacle, Scenery } from '../../../sim/core/mapdef.ts';
import { mirrored, obstacleOf } from '../pieces.ts';
import { camps, hearths, hollows, ledges, structures, watchposts } from './layout.ts';

/** Towers, Beacons and Daywells stand in the way, fallen or not. */
const BASE: Record<string, number> = { tower: 1.35, beacon: 1.2, daywell: 2.9 };
const CORNERS = 10;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

function ring(x: number, y: number, radius: number): number[] {
  return Array.from({ length: CORNERS }, (_, i) => radians((i / CORNERS) * 360)).flatMap((angle) => [
    x + Math.cos(angle) * radius,
    y + Math.sin(angle) * radius,
  ]);
}

/** A piece, with its direction in degrees. `height` only where it does not simply stand on the land. */
function item(piece: string, x: number, y: number, degrees = 0, scale = 1, height?: number): Scenery {
  return { piece, x, y, turn: radians(degrees), scale, ...(height === undefined ? {} : { height }) };
}

/** Something seen from a place: so many units away in a direction. */
function around(
  { x, y }: { x: number; y: number },
  degrees: number,
  far: number,
  piece: string,
  turn = degrees,
  scale = 1,
  height?: number,
): Scenery {
  const angle = radians(degrees);
  return item(piece, x + Math.cos(angle) * far, y + Math.sin(angle) * far, turn, scale, height);
}

const middle = { x: 0, y: 0 };
const base = { x: -109.5, y: 0 };
const [hearth] = hearths;

/** Dawn half: pieces that stand in the way of units. */
const halfSolids: readonly Scenery[] = [
  // Two curved walls shield opposite quarters of the plaza, broken dials lie in the other two.
  around(middle, 45, 12, 'rimwall'),
  around(middle, 136, 13.4, 'gnomon', 24),
  item('stall_dawn', -125.4, 8.6, -66),
  around(base, 247, 17.4, 'supplies_dawn', 30),
  around(base, 118, 17.6, 'supplies_dawn', 200),
  around(base, 125, 17.4, 'bale', 70),
  around(base, 238, 17.7, 'bale', -20),
  ...[60, 120, 240, 300].map((degrees) => around(hearth, degrees, 7.4, 'lamp_dawn', degrees + 180)),
  item('lamp_dawn', -100.8, 11.4, 180),
  item('lamp_dawn', -100.8, -11.4, 180),
];

const WALL_RADIUS = 20.7;
/** One rampart is six units long. */
const WALL_STEP = (Math.asin(3 / WALL_RADIUS) * 360) / Math.PI;

/** Ramparts around the back of the base, with a bastion at every second joint and at both ends. */
const backWall: readonly Scenery[] = [
  ...Array.from({ length: 10 }, (_, i) =>
    around(base, 180 + (i - 4.5) * WALL_STEP, WALL_RADIUS, 'rampart_dawn', 180 + (i - 4.5) * WALL_STEP, 1, 0),
  ),
  ...[0, 2, 4, 6, 8, 10].map((i) =>
    around(base, 180 + (i - 5) * WALL_STEP, WALL_RADIUS + 0.3, 'bastion_dawn', 0, 1, 0),
  ),
];

/** Walls left and right of a gate. `out` is the direction of the lane, `gaps` say where the rock begins. */
function gateWall(spot: { x: number; y: number }, out: number, gaps: readonly [number, number]): Scenery[] {
  return gaps.flatMap((gap, i) => {
    const side = out + (i === 0 ? 90 : -90);
    return [
      around(spot, side, gap + 1.2, 'bastion_dawn', 0, 1, 0.1),
      around(spot, side, gap + 5.2, 'rampart_dawn', out, 1, 0.35),
      around(spot, side, gap + 9, 'bastion_dawn', 0, 0.9, 0.5),
    ];
  });
}

const [still, moths, crawlers, thorn, moss, shards] = camps.filter(({ side }) => side === 0);

/** Dawn half: pieces on the rock, out of reach. */
const halfDistant: readonly Scenery[] = [
  ...backWall,
  ...gateWall({ x: -82.5, y: 0 }, 0, [9, 8.7]),
  ...gateWall({ x: -98.6, y: 35.4 }, 66, [3.5, 12]),
  ...gateWall({ x: -98.6, y: -35.4 }, -66, [11.8, 3.4]),
  // Every camp has its own neighbours, so that a glance tells where you are.
  around(still, 60, 7.6, 'ruin_arch', 120, 0.9),
  around(still, 84, 8.6, 'ruin_wall', 100, 0.9),
  around(still, 230, 7.6, 'ruin_wall', 50, 0.8),
  around(moths, 50, 6.8, 'lamp_dawn', 230, 1.25),
  around(moths, 160, 6.8, 'lamp_dawn', -20, 1.25),
  around(moths, 330, 8.4, 'lamp_dawn', 150, 1.25),
  around(crawlers, 90, 5.4, 'rock_2', 40, 1.5),
  around(crawlers, 115, 5.7, 'rock_1', 200, 1.25),
  around(thorn, 96, 8.4, 'dead_tree', 30, 1.1),
  around(thorn, 124, 8.5, 'dead_tree', 170, 0.9),
  around(thorn, 292, 7.6, 'ruin_wall', 200, 0.7),
  around(moss, 84, 8.2, 'ruin_wall', 90, 0.9),
  around(moss, 175, 6.8, 'rock_3', 60, 1.5),
  around(shards, 104, 9, 'rock_1', 90, 1.5),
  around(shards, 40, 9, 'ruin_wall', 40, 0.8),
  around(hollows[1], 38, 11, 'ruin_arch', 130, 0.9),
  around(hollows[1], 62, 11, 'ruin_wall', 62, 1),
  around(hollows[1], 142, 11, 'ruin_wall', 142, 1),
  around(hollows[1], 20, 13.4, 'dead_tree', 0, 1.1),
];

/** The rim behind the High Road belongs to nobody. */
const windmills: readonly Scenery[] = [
  item('windmill', -57, 74.6, -78, 1.35),
  item('windmill', -15, 76.4, -100, 1.5),
  item('windmill', 33, 76.6, -82, 1.4),
  item('windmill', 68, 73.4, -98, 1.3),
];

const standing: readonly Scenery[] = [
  item('hearth_dawn', hearths[0].x, 0),
  item('hearth_dusk', hearths[1].x, 0, 180),
  item('watchpost', watchposts[0].x, watchposts[0].y, 200),
  item('watchpost', watchposts[1].x, watchposts[1].y, 20),
];

const inTheWay = [...halfSolids, ...mirrored(halfSolids)];

export const solids: readonly Obstacle[] = [
  ...structures.map(
    ({ def, x, y }): Obstacle => ({ points: ring(x, y, BASE[def.split('.')[0]]), height: 3, style: 'rock' }),
  ),
  ...inTheWay.map(obstacleOf),
];

/** Boards at the edge of every ledge show where one can jump. This far along the way down. */
const EDGE = 0.55;
const springboards: readonly Scenery[] = ledges.map(({ from: [x, y], to }) => ({
  piece: 'springboard',
  x: x + (to[0] - x) * EDGE,
  y: y + (to[1] - y) * EDGE,
  turn: Math.atan2(to[1] - y, to[0] - x),
  scale: 1,
}));

export const scenery: readonly Scenery[] = [
  ...springboards,
  ...standing,
  ...inTheWay,
  ...halfDistant,
  ...mirrored(halfDistant),
  ...windmills,
];

const pool = (width: number, ...points: number[]): Carve => ({ points, width });

const halfWater: readonly Carve[] = [
  // Along the southern bank, through the reeds.
  pool(6, -66, -65.8, -52, -68.4, -38, -68.8),
  pool(6.4, -26, -69.2, -8, -68.4),
  // Northern bank.
  pool(4.6, -37.6, -57, -27, -56.2),
  pool(4.4, -13, -57.4, -4, -56.8),
  // Fords: the lane wades through.
  pool(5, -46, -55, -43.6, -62, -45, -69),
  pool(4, -75, -49.6, -69.6, -56.6),
];

/** The Low Road is flooded on both halves. The turned land there is the end of the High Road, so the shapes differ. */
export const water: readonly Carve[] = [
  ...halfWater,
  pool(6, 9, -68.6, 26, -69.4),
  pool(6.4, 37, -68.6, 50, -67.6, 64, -65.6),
  pool(4.6, 9, -55.4, 21, -56.2),
  pool(4.2, 40, -55, 52, -54.4),
  pool(5, 45, -55, 43, -62, 45.4, -69),
  pool(4, 75, -49.6, 69.6, -56.6),
  // Seepage in the clearing of the Mosshorn.
  pool(5.4, moss.x + 2, moss.y + 3),
  pool(5.4, -moss.x - 2, -moss.y - 3),
];
