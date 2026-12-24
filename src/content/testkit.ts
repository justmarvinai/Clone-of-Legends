/** Helpers for tests that need the real match: the whole map, the real champions, items and rules. */

import type { Slot } from '../sim/core/constants.ts';
import type { SimEvent } from '../sim/core/events.ts';
import type { Role } from '../sim/core/hero.ts';
import type { MapSpawn } from '../sim/core/mapdef.ts';
import type { Unit } from '../sim/core/unit.ts';
import { World } from '../sim/core/world.ts';
import { type DamageCause, type DamageType, dealDamage } from '../sim/systems/damage.ts';
import { run } from '../sim/testkit.ts';
import { content } from './index.ts';

const PLAIN = { talismans: ['blink', 'stoneskin'], oaths: ['long_blade', 'coin_purse', 'fleet_foot'] };

/** A match without waves of time: joined champions stand on their Hearths. */
export function startMatch(seats: readonly (readonly [string, 0 | 1, Role])[], loadout = PLAIN) {
  const world = new World(content, { seed: 5, map: 'meridian' });
  const heroes = seats.map(([def, team, role]) => world.join(def, team, role, loadout));
  return { world, heroes };
}

/** Open ground in the yard, away from every wall. */
export const YARD_X = -22;
export const YARD_Y = 6;

/** A champion among others on open ground, without a match. Places are counted from the champion. */
export function duel(champion: string, others: [string, 0 | 1, number, number][], level = 6) {
  const spawns: MapSpawn[] = [
    { def: champion, team: 0, x: YARD_X, y: YARD_Y },
    ...others.map(([def, team, x, y]) => ({ def, team, x: YARD_X + x, y: YARD_Y + y }) as MapSpawn),
  ];
  const world = new World(content, { seed: 3, map: 'yard', empty: true, spawns });
  const [hero, ...units] = world.units;
  world.setLevel(hero, level);
  hero.health = hero.stats.health;
  hero.mana = hero.stats.mana;
  const cast = (slot: Slot, x: number, y: number) =>
    world.issue(hero.id, { type: 'cast', slot, x: YARD_X + x, y: YARD_Y + y });
  return { world, hero, units, cast };
}

/** Lets time pass without computing it: rules that ask for the clock see a later one. */
export function skipTo(world: World, seconds: number): void {
  world.tick = Math.round(seconds * 60);
  world.time = seconds;
}

export function place(world: World, unit: Unit, x: number, y: number): void {
  unit.x = x;
  unit.y = y;
  unit.brush = world.grid.brushAt(x, y);
}

/** A blow that goes through the damage pipeline like every other one. */
export function strike(
  world: World,
  source: Unit,
  target: Unit,
  amount = 1e6,
  cause: DamageCause = 'attack',
  type: DamageType = 'true',
): void {
  dealDamage(world, {
    source,
    target,
    amount,
    type,
    cause,
    crit: false,
    area: false,
    visual: 'test',
    dirX: 1,
    dirY: 0,
  });
}

/** Issues a command and lets it act. */
export function act(
  world: World,
  unit: Unit,
  command: Parameters<World['issue']>[1],
  seconds = 1 / 60,
): SimEvent[] {
  world.issue(unit.id, command);
  return run(world, seconds);
}
