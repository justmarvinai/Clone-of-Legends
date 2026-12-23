import type { Command } from '../../src/sim/core/commands.ts';
import type { Rng } from '../../src/sim/core/rng.ts';
import type { Unit } from '../../src/sim/core/unit.ts';
import type { World } from '../../src/sim/core/world.ts';

/** Random but plausible player input, used to shake out crashes and stuck states. */
export function randomCommand(world: World, unit: Unit, rng: Rng): Command {
  const { width, height } = world.map;
  const near = rng.next() < 0.7;
  const x = near ? unit.x + rng.range(-12, 12) : rng.range(-width / 2, width / 2);
  const y = near ? unit.y + rng.range(-12, 12) : rng.range(-height / 2, height / 2);
  const roll = rng.next();
  if (roll < 0.45) return { type: 'move', x, y };
  if (roll < 0.6) return { type: 'attackMove', x, y };
  if (roll < 0.7) return { type: 'attack', target: world.units[rng.int(world.units.length)].id };
  if (roll < 0.73) return { type: rng.next() < 0.5 ? 'stop' : 'hold' };
  return { type: 'cast', slot: (['Q', 'W', 'E', 'R', 'D'] as const)[rng.int(5)], x, y };
}
