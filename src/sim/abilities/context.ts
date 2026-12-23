import { atRank } from '../core/defs.ts';
import type { AbilityState, ActiveCast, Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';

/** Everything an ability script needs. */
export interface AbilityContext {
  world: World;
  caster: Unit;
  ability: AbilityState;
  /** Target point, already limited to the range for circle abilities. */
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  /** Only for abilities that are aimed at one unit. */
  target: Unit | null;
  /** Tunable number of the current rank. */
  value: (name: string) => number;
}

/** Numbers that say how much ground an ability covers. Effects make them larger with `memory.larger<slot>`. */
const SIZES = ['radius', 'width', 'spread'];

export function makeContext(world: World, caster: Unit, cast: ActiveCast): AbilityContext {
  const { ability } = cast;
  const { rank } = ability;
  const larger = 1 + (caster.memory[`larger${ability.slot}`] ?? 0);
  return {
    world,
    caster,
    ability,
    x: cast.x,
    y: cast.y,
    dirX: cast.dirX,
    dirY: cast.dirY,
    target: cast.target,
    value: (name) =>
      atRank(ability.def.values[name], rank) * (larger > 1 && SIZES.includes(name) ? larger : 1),
  };
}
