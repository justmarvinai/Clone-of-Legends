import { ITEM_KEYS } from '../core/constants.ts';
import { addEffect, removeEffect } from '../core/effects.ts';
import { ITEM_SLOTS } from '../core/hero.ts';
import type { ItemDef, OwnedItem } from '../core/items.ts';
import { type AbilityState, setMod, type Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';

/** Makes stats, effects and keys of a champion match what is in the bag. Running cooldowns stay with the item. */
export function applyItems(world: World, unit: Unit): void {
  const { hero } = unit;
  if (!hero) return;
  const cooldowns = new Map<string, { readyAt: number; duration: number }>();
  for (let i = unit.abilities.length - 1; i >= 0; i--) {
    const { slot, def, readyAt, duration } = unit.abilities[i];
    if (!(ITEM_KEYS as readonly string[]).includes(slot)) continue;
    cooldowns.set(def.id, { readyAt, duration });
    unit.abilities.splice(i, 1);
  }
  const wanted = new Set<string>();
  for (let i = 0; i < ITEM_SLOTS; i++) {
    const owned = hero.items[i];
    const { def } = owned ?? {};
    setMod(unit, `bag:${i}`, def?.mod ?? null);
    if (def?.effect) wanted.add(def.effect.id);
    if (!def?.active) continue;
    const known = cooldowns.get(def.active.id);
    unit.abilities.push({
      slot: ITEM_KEYS[i],
      def: def.active,
      rank: 1,
      readyAt: known?.readyAt ?? 0,
      duration: known?.duration ?? 0,
    });
  }
  // The effect of an item counts once, however many pieces somebody carries.
  for (const { key, def } of unit.effects.slice()) {
    if (key.startsWith('item.') && !wanted.has(def.id)) removeEffect(world, unit, key);
  }
  for (const owned of hero.items) {
    const effect = owned?.def.effect;
    if (effect && !unit.effects.some(({ key }) => key === `item.${effect.id}`)) {
      addEffect(world, unit, effect, { key: `item.${effect.id}` });
    }
  }
}

/** Using a consumable takes one piece away. */
export function spendItem(world: World, unit: Unit, ability: AbilityState): void {
  const { hero } = unit;
  const index = (ITEM_KEYS as readonly string[]).indexOf(ability.slot);
  const owned = hero?.items[index];
  if (!hero || !owned) return;
  hero.undo.length = 0;
  if (!owned.def.stack) return;
  owned.count--;
  if (owned.count <= 0) hero.items[index] = null;
  applyItems(world, unit);
}

export function owns(unit: Unit, item: string): boolean {
  return unit.hero?.items.some((owned) => owned?.def.id === item) ?? false;
}

/** Swaps an item for another one in the same slot, for example when a starter grows up. */
export function transform(world: World, unit: Unit, from: string, to: ItemDef): void {
  const { hero } = unit;
  const index = hero?.items.findIndex((owned) => owned?.def.id === from) ?? -1;
  if (!hero || index < 0) return;
  hero.items[index] = { def: to, count: 1, paid: hero.items[index]!.paid };
  applyItems(world, unit);
}

export function copyBag(items: readonly (OwnedItem | null)[]): (OwnedItem | null)[] {
  return items.map((owned) => (owned ? { ...owned } : null));
}
