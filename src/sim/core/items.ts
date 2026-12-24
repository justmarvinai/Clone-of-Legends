import type { AbilityDef, StatMod } from './defs.ts';
import type { EffectDef } from './effects.ts';

export type ItemGroup = 'starter' | 'consumable' | 'boots' | 'component' | 'finished';

/** What the shop filters by. */
export type ItemTag =
  'attack' | 'speed' | 'crit' | 'power' | 'mana' | 'defence' | 'health' | 'support' | 'haste';

export interface ItemDef {
  id: string;
  group: ItemGroup;
  tags: readonly ItemTag[];
  /** Full price. Parts that are already owned are taken off. */
  cost: number;
  from?: readonly string[];
  mod?: StatMod;
  effect?: EffectDef;
  /** Used with the key of its slot. */
  active?: AbilityDef;
  /** Of a family only one piece can be carried. */
  family?: string;
  /** Pieces that share a slot. Using one takes it away. */
  stack?: number;
}

export interface OathDef {
  id: string;
  rank: 'major' | 'minor';
  effect: EffectDef;
}

/** What a champion takes into a match. */
export interface Loadout {
  talismans: readonly string[];
  oaths: readonly string[];
}

export interface OwnedItem {
  def: ItemDef;
  count: number;
  /** Gold that was really paid, so selling right away gives nothing away. */
  paid: number;
}
