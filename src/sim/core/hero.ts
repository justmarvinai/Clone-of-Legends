import type { Loadout, OwnedItem } from './items.ts';

export const ITEM_SLOTS = 6;

export type Role = 'high' | 'wild' | 'mid' | 'low' | 'support';
export const ROLES: readonly Role[] = ['high', 'wild', 'mid', 'low', 'support'];

/** Everything a champion owns and has done in a match. Units that are not champions have none. */
export interface Hero {
  role: Role;
  loadout: Loadout;
  gold: number;
  /** All gold ever received. */
  earned: number;
  experience: number;
  /** Skill points that are not spent yet. */
  points: number;
  items: (OwnedItem | null)[];
  lanterns: { charges: number; nextAt: number };
  kills: number;
  deaths: number;
  assists: number;
  /** Takedowns since the last death, or deaths since the last takedown as a negative number. */
  streak: number;
  lastHits: number;
  camps: number;
  damage: { champions: number; structures: number; monsters: number };
  taken: number;
  healed: number;
  lanternsPlaced: number;
  lanternsBroken: number;
  /** Enemy champions who hurt it and friends who helped it: unit id and time. */
  hurtBy: Map<number, number>;
  helpedBy: Map<number, number>;
  /** States to go back to while standing in the shop. */
  undo: { gold: number; items: (OwnedItem | null)[] }[];
}

export function createHero(role: Role, loadout: Loadout, gold: number, charges: number): Hero {
  return {
    role,
    loadout,
    gold,
    earned: gold,
    experience: 0,
    points: 1,
    items: Array.from({ length: ITEM_SLOTS }, () => null),
    lanterns: { charges, nextAt: 0 },
    kills: 0,
    deaths: 0,
    assists: 0,
    streak: 0,
    lastHits: 0,
    camps: 0,
    damage: { champions: 0, structures: 0, monsters: 0 },
    taken: 0,
    healed: 0,
    lanternsPlaced: 0,
    lanternsBroken: 0,
    hurtBy: new Map(),
    helpedBy: new Map(),
    undo: [],
  };
}
