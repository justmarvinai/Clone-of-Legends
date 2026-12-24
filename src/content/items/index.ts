import type { EffectDef } from '../../sim/core/effects.ts';
import type { ItemDef } from '../../sim/core/items.ts';
import { components } from './components.ts';
import { fighterEffects, fighterItems } from './fighter.ts';
import { mageItems } from './mage.ts';
import { marksmanEffects, marksmanItems } from './marksman.ts';
import { allBoots, starterEffects, starters } from './starters.ts';
import { supportEffects, supportItems } from './support.ts';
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

/** Badges that items put on champions. The interface reads their numbers. */
export const itemEffects: readonly EffectDef[] = [
  ...starterEffects,
  ...marksmanEffects,
  ...fighterEffects,
  ...supportEffects,
];
