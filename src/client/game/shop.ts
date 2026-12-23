import type { Build } from '../../content/champions/presets.ts';
import { content } from '../../content/index.ts';
import { clashes, plan } from '../../sim/core/bag.ts';
import type { RejectReason } from '../../sim/core/commands.ts';
import type { ItemDef, ItemTag, OwnedItem } from '../../sim/core/items.ts';
import type { OwnItem } from '../../worker/protocol.ts';
import { itemOf } from './kit.ts';

export type Bag = readonly (OwnedItem | null)[];

/** Things nobody can buy, like the grown satchels, stay out of sight. */
export const goods: readonly ItemDef[] = content.items.filter(({ cost }) => cost > 0);

export function bagOf(items: readonly (OwnItem | null)[]): Bag {
  return items.map((item) => {
    const def = item && itemOf(item.id);
    return def ? { def, count: item.count, paid: 0 } : null;
  });
}

export interface Offer {
  item: ItemDef;
  /** What is left to pay with the parts from the bag. */
  price: number;
  /** Slots of the bag that would be used up. */
  parts: number[];
  /** Why it cannot be bought, null when it can. */
  reason: RejectReason | null;
}

/** The same answer the simulation will give. */
export function offerFor(item: ItemDef, bag: Bag, gold: number, open: boolean): Offer {
  const { price, parts, slot } = plan(bag, item, itemOf);
  let reason: RejectReason | null = null;
  if (!open) reason = 'shop';
  else if (clashes(bag, item, parts)) reason = 'unique';
  else if (slot < 0) reason = 'full';
  else if (gold < price) reason = 'gold';
  return { item, price, parts, reason };
}

/** `words` is everything written about the item. Every word of the search has to appear in it. */
export function matches(item: ItemDef, words: string, query: string, tag: ItemTag | null): boolean {
  if (tag && !item.tags.includes(tag)) return false;
  const text = words.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

/** In the bag, or already built into something in the bag. */
export function isOwned(id: string, bag: Bag): boolean {
  const contains = (def: ItemDef): boolean =>
    def.id === id ||
    (def.from ?? []).some((part) => {
      const piece = itemOf(part);
      return piece !== undefined && contains(piece);
    });
  return bag.some((owned) => owned !== null && contains(owned.def));
}

export interface Step {
  item: ItemDef;
  owned: boolean;
  /** The first one that is still missing. */
  next: boolean;
}

/** The suggested items in order, with a mark on the one that comes next. */
export function stepsOf(build: Build, bag: Bag): Step[] {
  let found = false;
  return build.items.flatMap((id) => {
    const item = itemOf(id);
    if (!item) return [];
    const owned = isOwned(id, bag);
    const next = !owned && !found;
    if (next) found = true;
    return [{ item, owned, next }];
  });
}

/** Parts of an item that are not in the bag yet, big ones first. Every kind once. */
export function missingParts(item: ItemDef, bag: Bag): ItemDef[] {
  const ids: string[] = bag.map((owned) => owned?.def.id ?? '');
  const missing = new Set<ItemDef>();
  const walk = (def: ItemDef) => {
    for (const id of def.from ?? []) {
      const index = ids.indexOf(id);
      if (index >= 0) {
        ids[index] = '';
        continue;
      }
      const part = itemOf(id);
      if (!part) continue;
      missing.add(part);
      walk(part);
    }
  };
  walk(item);
  return [...missing].sort((a, b) => b.cost - a.cost);
}

/** Items this one is a part of. */
export const becomes = ({ id }: ItemDef): ItemDef[] => goods.filter(({ from }) => from?.includes(id));
