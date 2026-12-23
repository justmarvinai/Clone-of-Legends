import type { Content } from '../sim/core/defs.ts';
import { juno } from './champions/juno/index.ts';
import { yard } from './map/yard.ts';
import { trainingUnits } from './training/units.ts';

export const content: Content = {
  units: [juno, ...trainingUnits],
  maps: [yard],
};
