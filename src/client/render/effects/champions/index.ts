import type { DrawnShot, EffectScript } from '../kit.ts';
import { bastianEffects } from './bastian.ts';
import { brannochEffects } from './brannoch.ts';
import { barrowEffects, dunmarrowEffects } from './dunmarrow.ts';
import { junoEffects } from './juno.ts';
import { kessrithEffects } from './kessrith.ts';
import { nimEffects } from './nim.ts';
import { okkoEffects } from './okko.ts';
import { lampEffects, oonaEffects } from './oona.ts';
import { vesperaEffects } from './vespera.ts';
import { ysoldeEffects } from './ysolde.ts';

/** By the name of the figure, so somebody who only looks like a champion looks like one in every way. */
export const scripts: Readonly<Record<string, EffectScript>> = {
  juno: junoEffects,
  brannoch: brannochEffects,
  ysolde: ysoldeEffects,
  kessrith: kessrithEffects,
  vespera: vesperaEffects,
  oona: oonaEffects,
  'oona.lamp': lampEffects,
  dunmarrow: dunmarrowEffects,
  'dunmarrow.barrow': barrowEffects,
  nim: nimEffects,
  okko: okkoEffects,
  bastian: bastianEffects,
};

/** Shots that are more than a trace of light. */
export const drawnShots: Readonly<Record<string, DrawnShot>> = Object.assign(
  {},
  ...Object.values(scripts).map(({ shots }) => shots),
);
