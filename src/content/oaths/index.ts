import type { OathDef } from '../../sim/core/items.ts';
import { majorOaths } from './major.ts';
import { minorOaths } from './minor.ts';

export const oaths: readonly OathDef[] = [...majorOaths, ...minorOaths];
