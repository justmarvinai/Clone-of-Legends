import type { Slot } from '../../sim/core/constants.ts';
import type { Role } from '../../sim/core/hero.ts';
import type { Loadout } from '../../sim/core/items.ts';
import type { Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';
import type { Build } from '../shopping.ts';

/** What a profile gets to decide with. */
export interface Moment {
  world: World;
  unit: Unit;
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
  ready: (slot: Slot) => boolean;
  /** Uses an ability at a place, with the aim of a human. Returns true when it was used. */
  cast: (slot: Slot, x: number, y: number, target?: Unit) => boolean;
  /** Where the foe will be in so many seconds. */
  ahead: (seconds: number) => { x: number; y: number };
}

/** How a champion is played by a bot. */
export interface Profile {
  champion: string;
  roles: readonly Role[];
  /** Distance it likes to keep in a fight. */
  spacing: number;
  /** Order in which basic abilities are maxed. */
  skills: readonly Slot[];
  loadout: (role: Role) => Loadout;
  build: (role: Role) => Build;
  /** One step of a serious fight. Returns true when it did something other than attacking. */
  fight: (moment: Moment) => boolean;
  /** Cheap hits while laning. */
  poke: (moment: Moment) => boolean;
  /** Gets away from foes. */
  flee: (moment: Moment) => boolean;
  /** Clears minions or monsters around the target. */
  clear: (moment: Moment) => boolean;
}
