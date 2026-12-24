import type { AbilityDef } from '../../sim/core/defs.ts';
import { blink } from './blink.ts';
import { brand } from './brand.ts';
import { cinderTrail, slipstream } from './ground.ts';
import { sharedBreath, stoneskin, unbind } from './rescue.ts';
import { waygate } from './waygate.ts';

/** All Talismans in the order of the menu. */
export const talismans: readonly AbilityDef[] = [
  blink,
  cinderTrail,
  sharedBreath,
  stoneskin,
  slipstream,
  unbind,
  waygate,
  brand,
];
