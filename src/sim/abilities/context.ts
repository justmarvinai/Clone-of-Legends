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
  /** Tunable number of the current rank. */
  value: (name: string) => number;
}

export function makeContext(world: World, caster: Unit, cast: ActiveCast): AbilityContext {
  const { ability } = cast;
  const { rank } = ability;
  return {
    world,
    caster,
    ability,
    x: cast.x,
    y: cast.y,
    dirX: cast.dirX,
    dirY: cast.dirY,
    value: (name) => atRank(ability.def.values[name], rank),
  };
}
