import { sheepOf } from '../../content/champions/bastian/flock.ts';
import { presetOf } from '../../content/champions/presets.ts';
import { hypot } from '../../sim/core/math.ts';
import { hasStatus } from '../../sim/systems/status.ts';
import type { Profile } from './profile.ts';

const flight = (gap: number) => 0.28 + gap / 17;

export const bastianProfile: Profile = {
  ...presetOf('bastian'),
  kind: 'tank',
  spacing: 1,
  reach: 8.4,
  skills: ['Q', 'W', 'E'],
  weight: { Q: 1.4 },
  hold: { Q: 0.8, E: 0.4, R: 0.7 },
  fight({ unit, foe, gap, friends, foes, chances, finesse, ready, cast, ahead, dirX, dirY }) {
    const crowd = foes.filter((other) => hypot(other.x - foe.x, other.y - foe.y) < 6).length;
    if (gap < 15 && ready('R') && chances > 0.4 && (crowd > 1 || foe.health < foe.stats.health * 0.5)) {
      const { x, y } = ahead(0.65 + gap / 15);
      if (cast('R', x, y)) return true;
    }
    const held = hasStatus(foe, 'stun') || foe.motion?.forced;
    // With one sheep only as a last resort: the more of them, the longer the flight.
    if (gap < 8.4 && !held && ready('Q') && (finesse === 0 || sheepOf(unit) > 1 || gap < 3)) {
      const { x, y } = ahead(flight(gap));
      if (cast('Q', x, y)) return true;
    }
    if (gap > unit.def.radius + foe.def.radius + 2.6 || held || !ready('E')) return false;
    // Over to the others when they are close, otherwise away from where the foe wants to go.
    const mate = friends.find((friend) => friend !== unit && hypot(friend.x - unit.x, friend.y - unit.y) < 9);
    const [x, y] = mate ? [mate.x, mate.y] : [unit.x - dirX * 4, unit.y - dirY * 4];
    return cast('E', x, y);
  },
  poke({ unit, gap, ready, cast, ahead }) {
    if (unit.mana < unit.stats.mana * 0.5 || gap > 7.5 || !ready('Q') || sheepOf(unit) < 3) return false;
    const { x, y } = ahead(flight(gap));
    return cast('Q', x, y);
  },
  flee({ unit, foe, gap, ready, cast, ahead, dirX, dirY }) {
    // Hooked and thrown to the other side, away from home.
    if (gap < 3.4 && ready('E') && cast('E', unit.x + dirX * 4, unit.y + dirY * 4)) return true;
    if (gap < 7 && ready('Q')) {
      const { x, y } = ahead(flight(gap));
      if (cast('Q', x, y)) return true;
    }
    return foe !== unit && gap < 8 && ready('W') && cast('W', unit.x, unit.y, unit);
  },
  clear({ unit, foe, gap, ready, cast }) {
    if (unit.mana < unit.stats.mana * 0.65 || gap > 7) return false;
    return ready('Q') && cast('Q', foe.x, foe.y);
  },
  help({ unit, ready, cast }, friend, need) {
    if (need < (friend === unit ? 0.5 : 0.32) || !ready('W')) return false;
    if (hypot(friend.x - unit.x, friend.y - unit.y) > 8) return false;
    return cast('W', friend.x, friend.y, friend);
  },
};
