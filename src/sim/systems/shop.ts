import type { RejectReason } from '../core/commands.ts';
import { type Hero, ITEM_SLOTS } from '../core/hero.ts';
import type { ItemDef, OwnedItem } from '../core/items.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { applyItems, copyBag } from './items.ts';

const MAX_UNDO = 12;

export interface Purchase {
  /** What still has to be paid. */
  price: number;
  /** Slots whose content is used up. */
  parts: number[];
  /** Slot in which the item ends up, -1 when there is no room. */
  slot: number;
}

export function itemById(world: World, id: string): ItemDef | undefined {
  return world.content.items.find((item) => item.id === id);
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
function clashes(items: readonly (OwnedItem | null)[], item: ItemDef, parts: readonly number[]): boolean {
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

/** The shop is open next to the own Hearth, and while waiting for the return. */
export function canShop(world: World, unit: Unit): boolean {
  const { match } = world.map;
  if (!match || !unit.hero || unit.team === 2) return false;
  if (!unit.alive) return true;
  const { x, y } = match.hearths[unit.team];
  return Math.hypot(unit.x - x, unit.y - y) <= match.rules.hearth.shopRadius;
}

export function whyNotBuy(world: World, unit: Unit, item: ItemDef | undefined): RejectReason | null {
  const { hero } = unit;
  if (!hero || !item || item.cost <= 0) return 'shop';
  if (!canShop(world, unit)) return 'shop';
  const { price, parts, slot } = plan(hero.items, item, (id) => itemById(world, id));
  if (clashes(hero.items, item, parts)) return 'unique';
  if (slot < 0) return 'full';
  return hero.gold < price ? 'gold' : null;
}

export function buy(world: World, unit: Unit, hero: Hero, id: string): void {
  const item = itemById(world, id);
  const reason = whyNotBuy(world, unit, item);
  if (reason || !item) {
    world.emit({ type: 'refused', unit: unit.id, reason: reason ?? 'shop' });
    return;
  }
  const { price, parts, slot } = plan(hero.items, item, (name) => itemById(world, name));
  remember(hero, price);
  hero.gold -= price;
  let paid = price;
  for (const index of parts) {
    paid += hero.items[index]!.paid;
    hero.items[index] = null;
  }
  const same = hero.items[slot];
  if (same) hero.items[slot] = { def: item, count: same.count + 1, paid: same.paid + paid };
  else hero.items[slot] = { def: item, count: 1, paid };
  applyItems(world, unit);
  world.emit({ type: 'shopping', unit: unit.id, done: 'buy', item: item.id });
}

/** Gold for one piece in a slot. */
export function saleValue(world: World, owned: OwnedItem): number {
  const share = world.map.match?.rules.shop.sellShare ?? 0;
  return Math.round((owned.paid / owned.count) * share);
}

export function sell(world: World, unit: Unit, hero: Hero, index: number): void {
  const owned = hero.items[index];
  if (!owned || !canShop(world, unit)) {
    world.emit({ type: 'refused', unit: unit.id, reason: 'shop' });
    return;
  }
  const value = saleValue(world, owned);
  remember(hero, -value);
  hero.gold += value;
  if (owned.count > 1) {
    const paid = owned.paid * (1 - 1 / owned.count);
    hero.items[index] = { ...owned, count: owned.count - 1, paid };
  } else hero.items[index] = null;
  applyItems(world, unit);
  world.emit({ type: 'shopping', unit: unit.id, done: 'sell', item: owned.def.id });
}

export function undo(world: World, unit: Unit, hero: Hero): void {
  const last = canShop(world, unit) ? hero.undo.pop() : undefined;
  if (!last) {
    world.emit({ type: 'refused', unit: unit.id, reason: 'shop' });
    return;
  }
  // Income that arrived in the meantime stays.
  hero.gold += last.gold;
  hero.items = last.items;
  applyItems(world, unit);
  world.emit({ type: 'shopping', unit: unit.id, done: 'undo', item: '' });
}

export function swap(world: World, unit: Unit, hero: Hero, from: number, to: number): void {
  const { items } = hero;
  if (![from, to].every((i) => Number.isInteger(i) && i >= 0 && i < ITEM_SLOTS)) return;
  [items[from], items[to]] = [items[to], items[from]];
  applyItems(world, unit);
}

/** Keeps the bag and the gold that comes back when the step is undone. */
function remember(hero: Hero, gold: number): void {
  hero.undo.push({ gold, items: copyBag(hero.items) });
  if (hero.undo.length > MAX_UNDO) hero.undo.shift();
}
