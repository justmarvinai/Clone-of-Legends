/**
 * The Broken Meridian: lanes, paths, clearings and what stands where.
 * Everything is written down for the dawn half in the west. The dusk half is the same land turned by 180 degrees,
 * so the dusk end of the High Road has the shape of the dawn end of the Low Road.
 */
import type { BrushPatch, CampSpot, Carve, Ledge, MapSpawn } from '../../../sim/core/mapdef.ts';
import { TIER } from '../../../sim/core/mapdef.ts';

export const WIDTH = 260;
export const HEIGHT = 170;

/** A line of points turned by 180 degrees, in the opposite order, so that it can be joined to the original. */
export function turned(points: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = points.length - 2; i >= 0; i -= 2) out.push(-points[i], -points[i + 1]);
  return out;
}

const HIGH = [-103, 9, -100, 22, -92.5, 39, -79, 53.5, -60, 60.5, -30, 63, 0, 62];
const MID = [-102.5, 0, -58, 0.6, -30, -1.4, -12, 0];
const LOW = [-103, -9, -100, -22, -92.5, -39, -79, -53.5, -60, -60.5, -30, -62.8, 0, -62];

/** From the dawn side to the dusk side: High Road, Sundial Way, Low Road. */
export const lanes: readonly (readonly number[])[] = [
  [...HIGH, ...turned(LOW).slice(2)],
  [...MID, ...turned(MID)],
  [...LOW, ...turned(HIGH).slice(2)],
];

const SEAM_NORTH = [1, 72, -2.5, 62, 0.5, 51, 5, 41, 4.5, 31, -1, 21, 1.8, 11];
/** The dry riverbed from north to south. */
export const seam = [...SEAM_NORTH, 0, 0, ...turned(SEAM_NORTH)];

export const hollows = [
  { x: 5, y: 37 },
  { x: -5, y: -37 },
] as const;

/** The Colossus walks from the middle of one hollow to the middle of the other. */
export const patrol = [5, 37, 3.5, 29, -1, 21, -0.6, 12, 0, 0, 0.6, -12, 1, -21, -3.5, -29, -5, -37];

const path = (width: number, ...points: number[]): Carve => ({ points, width });

const half: readonly Carve[] = [
  // Base, with a round floor and three ways out.
  path(39, -109.5, 0),
  path(15, ...HIGH),
  path(17.5, ...MID),
  path(15, ...LOW),
  // The plaza, the Seam and its hollow.
  path(25, 0, 0),
  path(11, 0, 0, ...turned(SEAM_NORTH)),
  path(19.5, -5, -37),

  // North wing: Stillhorn, Lamp Moths, Rimecrawlers.
  path(13, -50, 31),
  path(11.5, -70.5, 36.5),
  path(11.5, -31, 22),
  path(6.6, -45, 7, -42.5, 17, -47, 26),
  path(6, -42.5, 17, -31, 22, -17, 26, 0, 26.5),
  path(6.6, -50, 31, -38, 38.5, -24, 41, -10, 38),
  path(6.2, -29.5, 40, -27.5, 49, -25, 58),
  path(6.2, -50, 31, -55, 43, -53, 58),
  path(5.6, -50, 31, -61, 34.5, -70.5, 36.5),
  path(6.6, -70.5, 36.5, -76, 26, -73.5, 14, -71, 6),
  path(5.6, -70.5, 36.5, -75, 46, -77, 53),
  path(5.4, -42.5, 17, -58, 17.5, -75, 20.5),

  // South wing: Thornmane, Mosshorn, Shardlings.
  path(13, -47, -27.5),
  path(12, -69, -34),
  path(11.5, -28, -39),
  path(6.6, -40, -7, -41, -17, -47, -27.5),
  path(6, -47, -27.5, -37, -33, -28, -39, -12, -37.5),
  path(6, -41, -17, -26, -19.5, -12, -21.5, 0, -21),
  path(6.2, -28, -39, -26, -49, -24, -58),
  path(6.2, -47, -27.5, -54, -41, -51, -57),
  path(6, -47, -27.5, -58, -27, -69, -34),
  path(6.6, -69, -34, -78.5, -24, -76.5, -12, -73, -6),
  path(5.6, -69, -34, -73, -45, -77, -52),
  path(5.2, -26, -19.5, -24.5, -29, -28, -39),
];

const turnedStrip = ({ points, width }: Carve): Carve => ({ points: turned(points), width });

export const carve: readonly Carve[] = [...half, ...half.map(turnedStrip)];

const halfBrush: readonly BrushPatch[] = [
  // High Road: narrow strips along the northern rim.
  path(2.8, -22, 69, -14.5, 68.4),
  path(2.8, -50, 67.6, -44, 68.4),
  path(2.6, -9.5, 57.2, -4.8, 56.2),
  // Low Road: wide reeds, made for two.
  path(4, -20.5, -67.6, -11.5, -67.2),
  path(4, -48, -67.4, -40.5, -67.8),
  path(3.4, -9.5, -57.6, -6, -57),
  path(3.2, -33.5, -57.4, -37, -57.6),
  // Sundial Way: at the mouths of the paths.
  path(3, -45, 10.4, -42.8, 13.6),
  path(3, -41.4, -10.6, -40.6, -14),
  // Jungle.
  path(3.4, -22, 24.4, -17, 26),
  path(3.4, -39.5, 37.4, -35.4, 39.4),
  path(3.2, -54.8, 41, -54.8, 45.4),
  path(3.4, -76.3, 27.6, -75.6, 22.4),
  path(3.2, -55, 17.2, -60, 17.6),
  path(3.4, -39.4, -31.6, -34.6, -34.4),
  path(3.2, -53.4, -39, -53.6, -44),
  path(3.4, -78.4, -26, -78, -20.6),
  path(3.2, -20.6, -20.4, -15.6, -21.2),
  path(3, -25, -26, -25.2, -30.6),
  // In the hollow and beside the Seam.
  path(3.4, -12.8, -33, -13.6, -29.6),
  path(3, 3.6, -16.4, 4.4, -12.8),
];

export const brush: readonly BrushPatch[] = [...halfBrush, ...halfBrush.map(turnedStrip)];

const halfLedges: readonly Ledge[] = [
  { from: [-40, 57.2], to: [-39, 47.2] },
  { from: [-38, -57], to: [-37.4, -47.2] },
];
const halfLedgeLand: readonly Carve[] = [path(5, -39, 47, -38.4, 41), path(5, -37.5, -47, -34, -38)];

/** Land below the ledges, and the drops themselves. */
export const ledges: readonly Ledge[] = halfLedges.flatMap(({ from, to }) => [
  { from, to },
  { from: [-from[0], -from[1]], to: [-to[0], -to[1]] },
]);
export const ledgeLand: readonly Carve[] = [...halfLedgeLand, ...halfLedgeLand.map(turnedStrip)];

const HALF_CAMPS: readonly Omit<CampSpot, 'side'>[] = [
  { camp: 'stillhorn', x: -51, y: 32.4, facing: -0.9 },
  { camp: 'moths', x: -71, y: 37.4, facing: -1 },
  { camp: 'crawlers', x: -31, y: 23, facing: -1.6 },
  { camp: 'thornmane', x: -47.6, y: -28.6, facing: 0.9 },
  { camp: 'mosshorn', x: -69.6, y: -35, facing: 0.8 },
  { camp: 'shardlings', x: -28.4, y: -39.6, facing: 1.2 },
];

export const camps: readonly CampSpot[] = HALF_CAMPS.flatMap((spot) => [
  { ...spot, side: 0 as const },
  { ...spot, x: -spot.x, y: -spot.y, facing: spot.facing + Math.PI, side: 1 as const },
]);

type Post = readonly [kind: string, x: number, y: number, facing: number, lane: number, tier: number];

const HALF_POSTS: readonly Post[] = [
  ['outer', -34, 68.2, -0.4, 0, TIER.outer],
  ['inner', -66.5, 63.6, -0.2, 0, TIER.inner],
  ['gate', -98.6, 35.4, 0.6, 0, TIER.gate],
  ['beacon', -95, 18.4, 0.6, 0, TIER.beacon],
  ['outer', -31, 5.2, 0, 1, TIER.outer],
  ['inner', -57.5, -4.8, 0, 1, TIER.inner],
  ['gate', -82.5, 5.4, 0, 1, TIER.gate],
  ['beacon', -91.6, -4.6, 0, 1, TIER.beacon],
  ['outer', -34, -68, 0.4, 2, TIER.outer],
  ['inner', -66.5, -63.6, 0.2, 2, TIER.inner],
  ['gate', -98.6, -35.4, -0.6, 2, TIER.gate],
  ['beacon', -95, -18.4, -0.6, 2, TIER.beacon],
  ['core', -101, 5.6, 0, -1, TIER.core],
  ['core', -101, -5.6, 0, -1, TIER.core],
  ['daywell', -108.4, 0, 0, -1, TIER.daywell],
];

const UNIT: Record<string, string> = { beacon: 'beacon', daywell: 'daywell' };

/** All structures of both sides. Dusk's towers of the High Road are the turned ones of dawn's Low Road. */
export const structures: readonly MapSpawn[] = HALF_POSTS.flatMap(([kind, x, y, facing, lane, tier]) => {
  const def = UNIT[kind] ?? `tower.${kind}`;
  return [
    { def: `${def}.dawn`, team: 0 as const, x, y, facing, lane, tier },
    {
      def: `${def}.dusk`,
      team: 1 as const,
      x: -x,
      y: -y,
      facing: facing + Math.PI,
      lane: lane < 0 ? -1 : 2 - lane,
      tier,
    },
  ];
});

export const hearths = [
  { x: -121, y: 0 },
  { x: 121, y: 0 },
] as const;

export const watchposts = [
  { x: 0.2, y: 16.4 },
  { x: -0.2, y: -16.4 },
] as const;
