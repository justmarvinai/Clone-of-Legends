import type { Content } from '../../sim/core/defs.ts';
import { lantern } from './lantern.ts';
import { recall } from './recall.ts';

/** What every champion can do in a match, whoever it is. */
export const common: Content['common'] = [
  { slot: 'L', def: lantern },
  { slot: 'B', def: recall },
];
