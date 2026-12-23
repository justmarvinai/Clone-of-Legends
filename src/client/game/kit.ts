import { content } from '../../content/index.ts';
import { ITEM_KEYS, type Slot } from '../../sim/core/constants.ts';
import type { AbilityDef, UnitDef } from '../../sim/core/defs.ts';
import type { ItemDef } from '../../sim/core/items.ts';

const itemTable = new Map(content.items.map((item) => [item.id, item]));

export const itemOf = (id: string): ItemDef | undefined => itemTable.get(id);

export const talismanOf = (id: string): AbilityDef | undefined =>
  content.talismans.find((def) => def.id === `talisman.${id}`);

/** What the player brought and carries. Null in the training yard. */
export interface Belongings {
  talismans: readonly string[];
  /** One id per slot, empty without an item. */
  items: readonly string[];
}

/** The champion with everything it can use right now: own abilities, Talismans, items, Lantern, way home. */
export class Kit {
  private champion: UnitDef | null = null;
  private key = '';
  private full: UnitDef | null = null;

  of(champion: UnitDef, belongings: Belongings | null): UnitDef {
    if (!belongings) return champion;
    const key = `${belongings.talismans.join()}|${belongings.items.join()}`;
    if (this.full && this.champion === champion && this.key === key) return this.full;
    const abilities: Partial<Record<Slot, AbilityDef>> = { ...champion.abilities };
    for (const { slot, def } of content.common) abilities[slot] = def;
    abilities.D = talismanOf(belongings.talismans[0]);
    abilities.F = talismanOf(belongings.talismans[1]);
    ITEM_KEYS.forEach((slot, i) => {
      abilities[slot] = itemOf(belongings.items[i])?.active;
    });
    this.champion = champion;
    this.key = key;
    this.full = { ...champion, abilities };
    return this.full;
  }
}
