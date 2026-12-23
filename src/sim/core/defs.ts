/** Shapes of the content data. The simulation defines them, `src/content` fills them in. */

import type { AbilityContext } from '../abilities/context.ts';
import type { DamageInfo } from '../systems/damage.ts';
import type { Slot, TeamId } from './constants.ts';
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
  pierce: number;
  /** Share of resistance ignored, 0 to 1. */
  piercePercent: number;
  lifesteal: number;
  /** Attack range between the edges of the two units. */
  range: number;
  moveSpeed: number;
  tenacity: number;
}

export type StatName = keyof Stats;

export interface StatMod {
  flat?: Partial<Stats>;
  /** Fractions of the unmodified value: 0.1 means +10%. */
  percent?: Partial<Stats>;
}

export type UnitKind = 'champion' | 'minion' | 'monster' | 'structure' | 'training';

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
  passive?: PassiveDef;
  /** Never moved by other units or effects. */
  anchored?: boolean;
  /** Health cannot fall below 1. */
  undying?: boolean;
  /** Seconds until it comes back at its spawn point. Undefined: gone for good. */
  respawn?: number;
  /** Decision hook for scripted units. Acts through commands only. */
  think?: (world: World, unit: Unit) => void;
}

export interface PassiveDef {
  id: string;
  values: Record<string, number>;
  onTick?: (world: World, unit: Unit, values: Record<string, number>) => void;
  beforeDamageDealt?: (world: World, unit: Unit, info: DamageInfo) => void;
  beforeDamageTaken?: (world: World, unit: Unit, info: DamageInfo) => void;
  onAttackHit?: (world: World, unit: Unit, target: Unit) => void;
  onTakedown?: (world: World, unit: Unit, victim: Unit) => void;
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
  | { shape: 'cone'; range: string; spread: string };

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
  /** All tunable numbers, one entry per rank or a single entry for all ranks. */
  values: Record<string, readonly number[]>;
  onStart?: (ctx: AbilityContext) => void;
  /** Second key press while the ability is still active. Returns true when it used the press. */
  recast?: (world: World, unit: Unit) => boolean;
  onRelease: (ctx: AbilityContext) => void;
}

export interface Obstacle {
  points: readonly number[];
  height: number;
  style: 'wall' | 'rock' | 'hut';
}

export interface MapSpawn {
  def: string;
  team: TeamId;
  x: number;
  y: number;
  facing?: number;
  /** Second patrol point for units that walk back and forth. */
  patrol?: readonly [number, number];
}

export interface MapDef {
  id: string;
  width: number;
  height: number;
  obstacles: readonly Obstacle[];
  start: { x: number; y: number };
  spawns: readonly MapSpawn[];
  /** Where the sparring partner of the player starts. */
  rival?: { x: number; y: number };
  /** Lane from the dawn side to the dusk side as x0, y0, x1, y1, … Dusk walks it backwards. */
  lane?: readonly number[];
  waves?: WaveDef;
  /** Seconds that have already passed when the player joins. */
  lead?: number;
  /** Enemies are only visible near the own team. */
  fog?: boolean;
  /** Pieces of scenery. Solid ones also appear in `obstacles`. Only the client reads them. */
  scenery?: readonly Scenery[];
  /** Winding dry riverbed, as a line of points. */
  seam?: readonly number[];
}

export interface WaveDef {
  /** Seconds until the first wave, and between waves. */
  first: number;
  every: number;
  /** Unit ids per team, in walking order. */
  units: readonly [readonly string[], readonly string[]];
  /** No new wave while a team still has this many. */
  limit: number;
}

export interface Scenery {
  piece: string;
  x: number;
  y: number;
  /** Radians, counter-clockwise. */
  turn: number;
  scale: number;
}

export interface Content {
  units: readonly UnitDef[];
  maps: readonly MapDef[];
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
    lifesteal: 0,
    range: 0,
    moveSpeed: 0,
    tenacity: 0,
  };
}

/** Value of a per-rank list. Lists with one entry apply to every rank. */
export function atRank(list: readonly number[], rank: number): number {
  return list[Math.min(list.length, Math.max(1, rank)) - 1];
}
