import { presetOf } from '../../content/champions/presets.ts';
import { findEffect } from '../../sim/core/effects.ts';
import type { Unit } from '../../sim/core/unit.ts';
import type { Moment, Profile } from './profile.ts';

/** Turn between two thrusts. The next one strikes harder from another side, and still hits. */
const TURN = 0.4;

const openThrusts = (unit: Unit) => findEffect(unit, 'ysolde.series')?.state.count ?? 0;

/** Thrusts at somebody. Close up she changes the side every time. */
function thrust({ unit, foe, gap, finesse, cast }: Moment, seconds: number, ahead: Moment['ahead']): boolean {
  const { x, y } = ahead(seconds);
  if (finesse === 0 || gap > 3.4) return cast('Q', x, y);
  const aside = openThrusts(unit) % 2 === 0 ? TURN : -TURN;
  const angle = Math.atan2(y - unit.y, x - unit.x) + aside;
  return cast('Q', unit.x + Math.cos(angle) * 4, unit.y + Math.sin(angle) * 4, foe);
}

export const ysoldeProfile: Profile = {
  ...presetOf('ysolde'),
  kind: 'fighter',
  spacing: 1,
  reach: 6.5,
  skills: ['Q', 'E', 'W'],
  weight: { Q: 2.3, E: 2 },
  hold: {},
  fight(moment) {
    const { world, unit, foe, gap, foes, chances, finesse, ready, cast, ahead } = moment;
    const health = foe.health / foe.stats.health;
    if (gap < 8 && health < 0.7 && health > 0.12 && chances > 0.42 && ready('R')) {
      if (cast('R', foe.x, foe.y, foe)) return true;
    }
    const struck = world.time - unit.lastDamagedAt < 0.4;
    const serious = foes.length > 1 || unit.health < unit.stats.health * 0.65;
    if (struck && serious && gap < 5 && ready('W') && cast('W', unit.x, unit.y)) return true;
    // One thrust to get there, the others between the blows.
    const swinging = finesse > 0 && gap < 2.6 && unit.attackReadyAt <= world.time + 0.1;
    if (gap < 6.4 && !swinging && ready('Q') && thrust(moment, 0.15, ahead)) return true;
    return gap < 3.2 && ready('E') && cast('E', unit.x, unit.y);
  },
  poke(moment) {
    const { unit, gap, ready, cast, ahead } = moment;
    if (openThrusts(unit) > 0 && gap < 5 && ready('Q')) return thrust(moment, 0.15, ahead);
    if (unit.mana < unit.stats.mana * 0.45) return false;
    if (gap < 4.6 && ready('Q') && thrust(moment, 0.15, ahead)) return true;
    return gap < 2.8 && ready('E') && cast('E', unit.x, unit.y);
  },
  flee({ unit, gap, world, ready, cast, dirX, dirY }) {
    if (gap < 6 && world.time - unit.lastDamagedAt < 0.6 && ready('W') && cast('W', unit.x, unit.y))
      return true;
    return gap < 7 && ready('Q') && cast('Q', unit.x - dirX * 4, unit.y - dirY * 4);
  },
  clear(moment) {
    const { unit, foe, gap, ready, cast, ahead } = moment;
    if (unit.mana < unit.stats.mana * 0.35 || gap > 4) return false;
    if (ready('Q') && thrust(moment, 0, ahead)) return true;
    return foe.def.kind === 'monster' && gap < 3 && ready('E') && cast('E', unit.x, unit.y);
  },
  evade: ({ unit, ready, cast }, x, y) => ready('Q') && cast('Q', unit.x + x * 4, unit.y + y * 4),
};
