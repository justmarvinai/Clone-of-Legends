import type { ItemDef } from '../sim/core/items.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { itemById, plan, whyNotBuy } from '../sim/systems/shop.ts';

/** What a champion buys, in order. */
export interface Build {
  start: readonly string[];
  items: readonly string[];
}

/** In the bag, or already built into something in the bag. */
function owned(world: World, unit: Unit, id: string): boolean {
  const contains = (def: ItemDef): boolean =>
    def.id === id ||
    (def.from ?? []).some((part) => {
      const piece = itemById(world, part);
      return piece !== undefined && contains(piece);
    });
  return unit.hero!.items.some((item) => item && contains(item.def));
}

/** The next finished piece on the list. */
export function nextItem(world: World, unit: Unit, build: Build): ItemDef | null {
  for (const id of build.items) {
    if (owned(world, unit, id)) continue;
    const item = itemById(world, id);
    if (item) return item;
  }
  return null;
}

/** Gold still missing for the next piece, or for the next useful part of it. */
export function goldGoal(world: World, unit: Unit, build: Build): number {
  const item = nextItem(world, unit, build);
  if (!item) return Infinity;
  return plan(unit.hero!.items, item, (id) => itemById(world, id)).price;
}

/** Parts of an item that are not in the bag yet, the expensive ones first. */
function missingParts(world: World, unit: Unit, item: ItemDef): ItemDef[] {
  const bag = unit.hero!.items.map((piece) => piece?.def.id ?? '');
  const missing: ItemDef[] = [];
  const walk = (def: ItemDef) => {
    for (const id of def.from ?? []) {
      const index = bag.indexOf(id);
      if (index >= 0) {
        bag[index] = '';
        continue;
      }
      const part = itemById(world, id);
      if (!part) continue;
      missing.push(part);
      walk(part);
    }
  };
  walk(item);
  return missing.sort((a, b) => b.cost - a.cost);
}

/** Buys as much as the gold allows. */
export function goShopping(world: World, unit: Unit, build: Build): void {
  const hero = unit.hero!;
  if (world.time < 60 && hero.items.every((item) => item === null)) {
    for (const id of build.start) world.issue(unit.id, { type: 'buy', item: id });
    return;
  }
  for (let i = 0; i < 12; i++) {
    const item = nextItem(world, unit, build);
    if (!item) return;
    const pick = [item, ...missingParts(world, unit, item)].find(
      (part) => whyNotBuy(world, unit, part) === null,
    );
    if (pick) {
      world.issue(unit.id, { type: 'buy', item: pick.id });
      continue;
    }
    if (whyNotBuy(world, unit, item) !== 'full') break;
    // Room for something better: the starter and the snacks have to go.
    const old = hero.items.findIndex(
      (piece) => piece?.def.group === 'starter' || piece?.def.group === 'consumable',
    );
    if (old < 0) return;
    world.issue(unit.id, { type: 'sell', index: old });
  }
  const snacks = hero.items.find((piece) => piece?.def.id === 'glowroot');
  const free = hero.items.filter((piece) => piece === null).length;
  if (world.time < 900 && !snacks && free > 1 && hero.gold >= 100) {
    world.issue(unit.id, { type: 'buy', item: 'glowroot' });
    world.issue(unit.id, { type: 'buy', item: 'glowroot' });
  }
}
