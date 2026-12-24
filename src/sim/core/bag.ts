import type { ItemDef, OwnedItem } from './items.ts';

/** What buying an item means for a bag. The shop of the simulation and the one on the screen both ask here. */
export interface Purchase {
  /** What still has to be paid. */
  price: number;
  /** Slots whose content is used up. */
  parts: number[];
  /** Slot in which the item ends up, -1 when there is no room. */
  slot: number;
}

/** What an item costs for this bag, and which parts it swallows. */
export function plan(
  items: readonly (OwnedItem | null)[],
  item: ItemDef,
  lookup: (id: string) => ItemDef | undefined,
): Purchase {
  const parts: number[] = [];
  const priceOf = (def: ItemDef, whole: boolean): number => {
    if (!whole) {
      const index = items.findIndex((owned, i) => owned?.def.id === def.id && !parts.includes(i));
      if (index >= 0) {
        parts.push(index);
        return 0;
      }
    }
    let price = def.cost;
    for (const id of def.from ?? []) {
      const part = lookup(id);
      if (part) price += priceOf(part, false) - part.cost;
    }
    return price;
  };
  const price = priceOf(item, true);
  const same = item.stack ? items.findIndex((o) => o?.def.id === item.id && o.count < item.stack!) : -1;
  let slot = same;
  if (slot < 0) slot = parts.length > 0 ? Math.min(...parts) : items.indexOf(null);
  return { price, parts, slot };
}

/** Items that can never be carried together. */
export function clashes(
  items: readonly (OwnedItem | null)[],
  item: ItemDef,
  parts: readonly number[],
): boolean {
  return items.some((owned, i) => {
    if (!owned || parts.includes(i)) return false;
    const { def } = owned;
    if (item.stack) return def.id === item.id && owned.count >= item.stack;
    if (def.id === item.id) return item.group === 'finished' || item.group === 'boots';
    if (item.group === 'starter' && def.group === 'starter') return true;
    if (item.group === 'boots' && def.group === 'boots') return true;
    return item.family !== undefined && item.family === def.family;
  });
}
