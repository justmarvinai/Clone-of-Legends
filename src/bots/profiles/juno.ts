import { presetOf } from '../../content/champions/presets.ts';
import type { Profile } from './profile.ts';

/** Seconds until a glint arrives: wind-up and flight. */
const flight = (gap: number) => 0.2 + gap / 46;

export const junoProfile: Profile = {
  ...presetOf('juno'),
  kind: 'marksman',
  spacing: 7.2,
  reach: 10,
  skills: ['Q', 'E', 'W'],
  weight: { Q: 1.2 },
  hold: {},
  fight({ unit, foe, gap, foes, chances, finesse, ready, cast, ahead, dirX, dirY, world }) {
    const low = foe.health / foe.stats.health;
    // The recoil is the way out, so nobody who thinks ahead spends it on an attack.
    if (gap < (finesse > 0 ? 3.4 : 4) && ready('E') && cast('E', foe.x, foe.y)) return true;
    // The long shot needs a second, so it is for those who run or fight somebody else.
    if (gap > 6 && gap < 26 && low < 0.45 && ready('R')) {
      const { x, y } = ahead(1.1);
      if (cast('R', x, y)) return true;
    }
    // Between two attacks, never instead of one.
    const waiting = finesse < 2 || gap > unit.stats.range + 1.4 || unit.attackReadyAt > world.time + 0.25;
    if (gap < 10 && waiting && ready('Q')) {
      const { x, y } = ahead(flight(gap));
      if (cast('Q', x, y)) return true;
    }
    const pressed = foes.length > 1 || chances < 0.5;
    if (pressed && unit.health < unit.stats.health * 0.6 && gap < 8 && ready('W')) {
      return cast('W', unit.x - dirX, unit.y - dirY);
    }
    return false;
  },
  poke({ unit, gap, ready, cast, ahead }) {
    if (gap > 10.5 || unit.mana < unit.stats.mana * 0.45 || !ready('Q')) return false;
    const { x, y } = ahead(flight(gap));
    return cast('Q', x, y);
  },
  flee({ unit, foe, gap, ready, cast, dirX, dirY }) {
    if (gap < 6 && ready('E') && cast('E', foe.x, foe.y)) return true;
    if (gap < 8 && unit.health < unit.stats.health * 0.35 && ready('W')) {
      return cast('W', unit.x - dirX * 2, unit.y - dirY * 2);
    }
    return false;
  },
  clear({ unit, foe, gap, ready, cast }) {
    if (unit.mana < unit.stats.mana * 0.5 || gap > 10 || !ready('Q')) return false;
    return cast('Q', foe.x, foe.y);
  },
  // She flies backwards: the shot goes to the other side.
  evade: ({ unit, ready, cast }, x, y) => ready('E') && cast('E', unit.x - x * 4, unit.y - y * 4),
};
