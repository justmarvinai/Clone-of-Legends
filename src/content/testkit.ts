/** Helpers for tests that need the real match: the whole map, the real champions, items and rules. */

import type { SimEvent } from '../sim/core/events.ts';
import type { Role } from '../sim/core/hero.ts';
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
