import { DAWN, DUSK } from '../../sim/core/constants.ts';
import type { MapDef, Scenery } from '../../sim/core/mapdef.ts';
import { mirrored, obstacleOf } from './pieces.ts';

const WIDTH = 112;
const HEIGHT = 58;

function item(piece: string, x: number, y: number, degrees = 0, scale = 1): Scenery {
  return { piece, x, y, turn: (degrees * Math.PI) / 180, scale };
}

const PLAZA = 10.8;
const wallAngle = 53;
const wall = item(
  'rimwall',
  Math.cos((wallAngle * Math.PI) / 180) * PLAZA,
  Math.sin((wallAngle * Math.PI) / 180) * PLAZA,
  wallAngle,
);

/** Dawn half: solid pieces. */
const solid: readonly Scenery[] = [
  { ...wall, x: -wall.x, y: -wall.y, turn: wall.turn + Math.PI },
  item('gnomon', -7.2, 9.6, 20),
  // The cliffs in the north.
  item('cliff_1', -51, 27.5, 4),
  item('cliff_2', -41, 28.6, -5),
  item('cliff_1', -30.5, 27.8, 3),
  item('cliff_2', -20.5, 28.9, -3),
  item('cliff_1', -10.5, 28.2, 8),
  // Rocks between the lane and the wild land.
  item('rock_1', -20.5, 11.2, 30, 1.25),
  item('rock_2', -17.6, 12.3, 200, 0.95),
  item('rock_3', -23.2, 12.6, 120, 1.1),
  item('rock_2', -41.5, 12, 15, 1.35),
  item('rock_1', -44.4, 13.2, 250, 1),
  item('rock_3', -15.5, -12, 80, 1.3),
  item('rock_1', -18.4, -12.9, 310, 0.9),
  item('rock_2', -30.5, -10.8, 140, 1.15),
  item('rock_3', -33, -12.2, 10, 1.35),
  item('rock_1', -35.6, -11.4, 190, 0.9),
  // Trees.
  item('tree_dawn_1', -27.5, 19.5, 40, 1.1),
  item('tree_dawn_2', -34, 21.5, 160, 1.2),
  item('tree_dawn_1', -47.5, 21, 260, 1.05),
  item('tree_dawn_2', -15, 20.5, 90, 1),
  item('tree_dawn_2', -25, -19.5, 20, 1.1),
  item('tree_dawn_1', -40, -18.5, 200, 1.15),
  item('tree_dawn_2', -49, -13.5, 310, 1),
  item('tree_dawn_1', -12, -21.5, 120, 1.05),
  // Around the tower.
  item('supplies_dawn', -37.5, 9.2, 15),
  item('fence', -43.5, -7.2, 4),
  item('fence', -40.7, -7.4, -10),
  item('bale', -46.5, -8.6, 25),
  item('lamp_dawn', -24.5, -5.6, 90),
  item('lamp_dawn', -40.5, 5.4, -90),
];

/** Outside the playable ground: only to look at. */
const distant: readonly Scenery[] = [
  item('cliff_2', -61, 24, 60),
  item('cliff_1', -62.5, 12, 85),
  item('cliff_2', -62, -12, 95),
  item('cliff_1', -60, -23, 120),
  item('cliff_1', -47, -33.5, 176, 0.8),
  item('cliff_2', -35, -34, 183, 0.75),
  item('cliff_1', -23, -33.6, 178, 0.75),
  item('cliff_2', -11, -34, 186, 0.8),
  item('tree_dawn_1', -53, -31, 0, 1.2),
  item('tree_dawn_2', -29, -31.5, 70, 1.1),
  item('tree_dawn_2', -40, 35, 0, 1.5),
  item('tree_dawn_1', -24, 35.5, 90, 1.6),
  item('tree_dawn_1', -52, 34, 200, 1.5),
  item('tree_dawn_2', -9, 35, 200, 1.4),
];

const solids = [...solid, ...mirrored(solid)];

/** The middle of Sundial Way: a finished piece of the final map. */
export const sundial: MapDef = {
  id: 'sundial',
  width: WIDTH,
  height: HEIGHT,
  start: { x: -38, y: -2 },
  rival: { x: 41, y: 2 },
  fog: true,
  scenery: [...solids, ...distant, ...mirrored(distant)],
  obstacles: solids.map(obstacleOf),
  lanes: [[-54, -1, -30, -1.4, -12, 0, 12, 0, 30, 1.4, 54, 1]],
  seam: [-5, 40, -2.5, 28, 2.2, 19, 1.5, 10, 0, 0, -1.5, -10, -2.2, -19, 2.5, -28, 5, -40],
  waves: {
    first: 2,
    every: 22,
    limit: 18,
    units: [
      [
        'shieldhand.dawn',
        'shieldhand.dawn',
        'shieldhand.dawn',
        'slinger.dawn',
        'slinger.dawn',
        'slinger.dawn',
      ],
      [
        'shieldhand.dusk',
        'shieldhand.dusk',
        'shieldhand.dusk',
        'slinger.dusk',
        'slinger.dusk',
        'slinger.dusk',
      ],
    ],
  },
  spawns: [
    { def: 'tower.dawn', team: DAWN, x: -31, y: 5.2, facing: 0 },
    { def: 'tower.dusk', team: DUSK, x: 31, y: -5.2, facing: Math.PI },
    // Practice corner behind the fence. Nobody but the player cares about it.
    { def: 'straw.post', team: DUSK, x: -45.2, y: -12.2, facing: 0.5 },
    { def: 'straw.post', team: DUSK, x: -42.4, y: -13.4, facing: 0.8 },
    { def: 'straw.post', team: DUSK, x: -39.4, y: -12.6, facing: 1.1 },
  ],
};

const FIGHTERS = ['brannoch.rival', 'juno.rival'];

/** Performance scene: ten champions and sixty minions fight without pause. */
export const stress: MapDef = {
  ...sundial,
  id: 'stress',
  start: { x: -9, y: 0 },
  rival: undefined,
  // The crowd needs this long to grow to its full size.
  lead: 32,
  waves: { ...sundial.waves!, first: 0.1, every: 4, limit: 30 },
  spawns: [
    ...sundial.spawns,
    ...[0, 1, 2, 3, 4].flatMap((i) => [
      ...(i === 0
        ? []
        : [{ def: FIGHTERS[i % 2], team: DAWN, x: -13 - i * 1.5, y: (i - 2) * 2, facing: 0 } as const]),
      { def: FIGHTERS[i % 2], team: DUSK, x: 13 + i * 1.5, y: (2 - i) * 2, facing: Math.PI } as const,
    ]),
  ],
};
