import type { Preset } from '../../content/champions/presets.ts';
import type { Slot } from '../../sim/core/constants.ts';
import type { Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';

/** Hands of a bot, as a profile gets to use them. */
export interface Tools {
  world: World;
  unit: Unit;
  /** 0 single abilities, 1 simple combos, 2 full combos with patience. */
  finesse: 0 | 1 | 2;
  ready: (slot: Slot) => boolean;
  /** Uses an ability at a place, with the aim of a human. Returns true when it was used. */
  cast: (slot: Slot, x: number, y: number, target?: Unit) => boolean;
}

/** What a profile gets to decide with. */
export interface Moment extends Tools {
  foe: Unit;
  /** Distance to the foe between the centres. */
  gap: number;
  /** Unit vector to the foe. */
  dirX: number;
  dirY: number;
  /** Champions around: friends include the bot itself. */
  friends: readonly Unit[];
  foes: readonly Unit[];
  /** Estimate of the fight, 0 to 1. */
  chances: number;
  /** Where the foe will be in so many seconds. */
  ahead: (seconds: number) => { x: number; y: number };
}

/** What a champion is for. Decides whom it goes for, where it stands and what it buys against. */
export type Kind = 'tank' | 'fighter' | 'assassin' | 'marksman' | 'mage' | 'enchanter';

type PerSlot = Partial<Record<Slot, number>>;

/** How a champion is played by a bot. */
export interface Profile extends Preset {
  kind: Kind;
  /** Distance it likes to keep in a fight. Below 3 it stands next to its target. */
  spacing: number;
  /** Distance from which it can start a fight. */
  reach: number;
  /** Order in which basic abilities are maxed. */
  skills: readonly Slot[];
  /** How often the damage of an ability usually counts in one use. 1 when nothing is said. */
  weight: PerSlot;
  /** Seconds of hard control. */
  hold: PerSlot;
  /** Damage of abilities that do not fit into the usual scheme. */
  punch?: (unit: Unit, slot: Slot, rank: number) => number | undefined;
  /** One step of a serious fight. Returns true when it did something other than attacking. */
  fight: (moment: Moment) => boolean;
  /** Cheap hits while laning. */
  poke: (moment: Moment) => boolean;
  /** Gets away from foes. */
  flee: (moment: Moment) => boolean;
  /** Clears minions or monsters around the target. */
  clear: (moment: Moment) => boolean;
  /** Steps out of danger with an ability, in this direction. `from` points to where a shot comes from. */
  evade?: (tools: Tools, dirX: number, dirY: number, from: { x: number; y: number } | null) => boolean;
  /** Does something for a friend. `need` says how badly it is in trouble, 0 to 1. */
  help?: (tools: Tools, friend: Unit, need: number) => boolean;
  /** Prepares a place while nothing happens, for example with lamps. */
  prepare?: (tools: Tools, x: number, y: number) => boolean;
}
