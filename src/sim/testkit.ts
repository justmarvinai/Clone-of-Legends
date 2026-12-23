/** Small helpers for simulation tests. */

import { TICK_RATE } from './core/constants.ts';
import { type Content, emptyStats, type UnitDef } from './core/defs.ts';
import type { SimEvent } from './core/events.ts';
import type { MapDef, MapSpawn } from './core/mapdef.ts';
import { World } from './core/world.ts';

export const field: MapDef = {
  id: 'field',
  width: 60,
  height: 40,
  start: { x: 0, y: 0 },
  spawns: [],
  obstacles: [{ points: [9.5, -8, 10.5, -8, 10.5, 8, 9.5, 8], height: 2, style: 'wall' }],
};

export const archer: UnitDef = {
  id: 'archer',
  kind: 'champion',
  radius: 0.75,
  height: 2,
  base: { ...emptyStats(), health: 1000, mana: 500, attack: 100, attackSpeed: 1, range: 6, moveSpeed: 5 },
  growth: { health: 100, attackSpeed: 0.1 },
  attack: { windup: 0.2, projectileSpeed: 30, visual: 'arrow' },
  abilities: {},
};

export const target: UnitDef = {
  ...archer,
  id: 'target',
  kind: 'training',
  base: { ...archer.base, attack: 50, range: 1, health: 500 },
  attack: { windup: 0.3, projectileSpeed: 0, visual: 'fist' },
};

/** Content without items, Talismans and the like. */
export const NOTHING: Content = {
  units: [],
  maps: [],
  items: [],
  talismans: [],
  oaths: [],
  effects: [],
  common: [],
};

export function makeWorld(spawns: MapSpawn[], units: UnitDef[] = [archer, target], seed = 1): World {
  const content: Content = { ...NOTHING, units, maps: [field] };
  return new World(content, { seed, map: 'field', spawns });
}

/** Steps for a duration in seconds and returns the events that happened. */
export function run(world: World, seconds: number): SimEvent[] {
  const seen: SimEvent[] = [];
  const ticks = Math.round(seconds * TICK_RATE);
  for (let i = 0; i < ticks; i++) {
    world.events.length = 0;
    world.step();
    seen.push(...world.events);
  }
  return seen;
}

export function ofType<T extends SimEvent['type']>(
  events: SimEvent[],
  type: T,
): Extract<SimEvent, { type: T }>[] {
  return events.filter((event) => event.type === type) as Extract<SimEvent, { type: T }>[];
}
