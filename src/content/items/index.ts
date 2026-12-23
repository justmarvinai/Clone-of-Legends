import type { ItemDef } from '../../sim/core/items.ts';
import { components } from './components.ts';
import { fighterItems } from './fighter.ts';
import { mageItems } from './mage.ts';
import { marksmanItems } from './marksman.ts';
import { allBoots, starters } from './starters.ts';
import { supportItems } from './support.ts';
import { tankItems } from './tank.ts';

/** Every item in the order of the shop. */
export const items: readonly ItemDef[] = [
  ...starters,
  ...allBoots,
  ...components,
  ...marksmanItems,
  ...fighterItems,
  ...mageItems,
  ...tankItems,
  ...supportItems,
];
