/** Shapes of the content data. The simulation defines them, `src/content` fills them in. */

import type { AbilityContext } from '../abilities/context.ts';
import type { RejectReason } from './commands.ts';
import type { Slot } from './constants.ts';
import type { EffectDef } from './effects.ts';
import type { ItemDef, OathDef } from './items.ts';
import type { MapDef } from './mapdef.ts';
import type { Unit } from './unit.ts';
import type { World } from './world.ts';

export interface Stats {
  health: number;
  healthRegen: number;
  mana: number;
  manaRegen: number;
  attack: number;
  power: number;
  armor: number;
  resist: number;
  /** Attacks per second. Growth and percentage modifiers scale the base value. */
  attackSpeed: number;
  crit: number;
  haste: number;
  /** Armor ignored by physical damage, flat and as a share from 0 to 1. */
  pierce: number;
  piercePercent: number;
  /** The same for Resist and magic damage. */
  magicPierce: number;
  magicPiercePercent: number;
  /** Share of attack damage that comes back as health. */
  lifesteal: number;
  /** Attack range between the edges of the two units. */
  range: number;
  moveSpeed: number;
  tenacity: number;
  /** Share by which slows are weaker. */
  slowResist: number;
  /** Share by which own heals and shields are stronger. */
  healPower: number;
  /** How far it sees. The base value comes from the kind of unit. */
  sight: number;
}

export type StatName = keyof Stats;

export interface StatMod {
  flat?: Partial<Stats>;
  /** Fractions of the unmodified value: 0.1 means +10%. */
  percent?: Partial<Stats>;
  /** Fractions of everything together, items included. */
  total?: Partial<Stats>;
}

export type UnitKind = 'champion' | 'minion' | 'monster' | 'structure' | 'ward' | 'training';

export interface AttackDef {
  /** Share of the attack interval spent before the hit leaves the weapon. */
  windup: number;
  /** Units per second. Zero means melee: the hit lands when the wind-up ends. */
  projectileSpeed: number;
  visual: string;
}

export interface UnitDef {
  id: string;
  /** Model and sounds of another unit. Defaults to the own id. */
  look?: string;
  kind: UnitKind;
  radius: number;
  /** Visual height, used for bars, picking and projectile origins. */
  height: number;
  base: Stats;
  /** Added per level after the first. `attackSpeed` is a fraction of the base value. */
  growth: Partial<Stats>;
  attack: AttackDef | null;
  abilities: Partial<Record<Slot, AbilityDef>>;
  passive?: EffectDef;
  /** Reward for the last hit, and what nearby champions learn from it. */
  worth?: Worth;
  /** Share of its full health that a tower shot takes. Undefined: towers hurt it like anybody else. */
  towerShare?: number;
  /** How far it sees. Defaults to the value of its kind. */
  sight?: number;
  /** Every attack takes exactly one point of health, everything else does nothing. */
  brittle?: boolean;
  /** Enemies need a detector to see it. */
  hidden?: boolean;
  /** Reveals hidden things and stealth this far around itself. */
  detects?: number;
  /** Looks like the champion it belongs to, for everybody on the other side. */
  decoy?: boolean;
  /** Never moved by other units or effects. */
  anchored?: boolean;
  /** Health cannot fall below 1. */
  undying?: boolean;
  /** Seconds until it comes back at its spawn point. Undefined: gone for good. */
  respawn?: number;
  /** Decision hook for scripted units. Acts through commands only. */
  think?: (world: World, unit: Unit) => void;
}

export interface Worth {
  gold: number;
  xp: number;
  /** Added per level of the unit after the first. */
  goldGrowth?: number;
  xpGrowth?: number;
}

/** What the player aims, and what the client draws while aiming. */
export type Targeting =
  | { shape: 'self' }
  | { shape: 'line'; range: string; width: string }
  | { shape: 'circle'; range: string; radius: string }
  /** A gate across the aim direction, centred on the target point. */
  | { shape: 'gate'; range: string; width: string }
  /** Two gates that meet at the target point. `reach` is how far each one travels. */
  | { shape: 'vice'; range: string; width: string; reach: string }
  | { shape: 'cone'; range: string; spread: string }
  /** One unit. The closest fitting one to the cursor is taken when the cursor is not exactly on it. */
  | { shape: 'unit'; range: string; side: TargetSide };

/**
 * Whom a targeted ability accepts. `rival` are enemy champions, `prey` are monsters and enemy minions,
 * `friend` are allied champions and, when nobody else is meant, the caster.
 */
export type TargetSide = 'enemy' | 'rival' | 'ally' | 'friend' | 'prey';

export interface AbilityDef {
  id: string;
  targeting: Targeting;
  maxRank: number;
  /** Per rank. */
  cooldown: readonly number[];
  mana: readonly number[];
  /** Seconds between the key press and the effect. */
  windup: number;
  /** Fraction of the cooldown that is paid when control interrupts the wind-up. */
  interrupted?: number;
  /** A movement ability: impossible while grounded or rooted. */
  mobility?: boolean;
  /** Any other order ends it early, and so does damage. */
  channel?: boolean;
  /** Works even while stunned or silenced. */
  whileControlled?: boolean;
  /** Further conditions. Returns null when it can be used. */
  whyNot?: (world: World, unit: Unit) => RejectReason | null;
  /** All tunable numbers, one entry per rank or a single entry for all ranks. */
  values: Record<string, readonly number[]>;
  onStart?: (ctx: AbilityContext) => void;
  /** Second key press while the ability is still active. Returns true when it used the press. */
  recast?: (world: World, unit: Unit) => boolean;
  onRelease: (ctx: AbilityContext) => void;
}

export interface Content {
  units: readonly UnitDef[];
  maps: readonly MapDef[];
  items: readonly ItemDef[];
  talismans: readonly AbilityDef[];
  oaths: readonly OathDef[];
  /** Buffs and Sigils that the rules hand out by name. */
  effects: readonly EffectDef[];
  /** What every champion can do in a match: the way home, the Lantern. */
  common: readonly { slot: Slot; def: AbilityDef }[];
}

export function emptyStats(): Stats {
  return {
    health: 0,
    healthRegen: 0,
    mana: 0,
    manaRegen: 0,
    attack: 0,
    power: 0,
    armor: 0,
    resist: 0,
    attackSpeed: 0,
    crit: 0,
    haste: 0,
    pierce: 0,
    piercePercent: 0,
    magicPierce: 0,
    magicPiercePercent: 0,
    lifesteal: 0,
    range: 0,
    moveSpeed: 0,
    tenacity: 0,
    slowResist: 0,
    healPower: 0,
    sight: 0,
  };
}

/** Value of a per-rank list. Lists with one entry apply to every rank. */
export function atRank(list: readonly number[], rank: number): number {
  return list[Math.min(list.length, Math.max(1, rank)) - 1];
}
