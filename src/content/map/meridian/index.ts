import type { MapDef } from '../../../sim/core/mapdef.ts';
import { rules } from '../../match/rules.ts';
import {
  brush,
  camps,
  carve,
  HEIGHT,
  hearths,
  hollows,
  lanes,
  ledgeLand,
  ledges,
  patrol,
  seam,
  structures,
  WIDTH,
  watchposts,
} from './layout.ts';
import { scenery, solids, water } from './scenery.ts';

const wave = (side: string): string[] => [
  ...Array<string>(3).fill(`shieldhand.${side}`),
  ...Array<string>(3).fill(`slinger.${side}`),
];

/** The Broken Meridian: three lanes, the Seam between the halves, and everything that lives there. */
export const meridian: MapDef = {
  id: 'meridian',
  width: WIDTH,
  height: HEIGHT,
  start: { x: hearths[0].x + 3, y: 0 },
  fog: true,
  carve: [...carve, ...ledgeLand],
  brush,
  ledges,
  obstacles: solids,
  scenery,
  lanes,
  seam,
  water,
  spawns: structures,
  waves: {
    first: 30,
    every: 28,
    limit: 24,
    units: [wave('dawn'), wave('dusk')],
    siege: {
      units: ['ram.dawn', 'ram.dusk'],
      plan: [
        { from: 0, nth: 3, count: 1 },
        { from: 900, nth: 2, count: 1 },
        { from: 1440, nth: 1, count: 1 },
        { from: 1800, nth: 1, count: 2 },
      ],
    },
    elite: ['zealot.dawn', 'zealot.dusk'],
    levelEvery: 90,
  },
  match: { rules, hearths, camps, hollows, patrol, watchposts },
};
