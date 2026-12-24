import { LINK, lampsOf } from '../../content/champions/oona/lamps.ts';
import { presetOf } from '../../content/champions/presets.ts';
import { hypot } from '../../sim/core/math.ts';
import type { Unit } from '../../sim/core/unit.ts';
import type { Moment, Profile, Tools } from './profile.ts';

const flight = (gap: number) => 0.2 + gap / 23;
/** Radius of the light of Festival Night. */
const FESTIVAL = 6.5;

/** Aims through a lamp when the way over it leads to the foe: the spark comes out stronger. */
function flicker({ world, unit, finesse, cast, gap, ahead }: Moment): boolean {
  const goal = ahead(flight(gap));
  if (finesse > 0 && gap > 4) {
    const lamps = lampsOf(world, unit);
    const angle = Math.atan2(goal.y - unit.y, goal.x - unit.x);
    const relay = lamps.find((lamp) => {
      const way = hypot(lamp.x - unit.x, lamp.y - unit.y);
      const turn = Math.atan2(lamp.y - unit.y, lamp.x - unit.x) - angle;
      return way < 8.5 && way < gap && Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < 0.18;
    });
    if (relay) return cast('Q', relay.x, relay.y);
  }
  return gap < 9 && cast('Q', goal.x, goal.y);
}

/** Puts a lamp at a place, unless one is burning close by. */
function light({ world, unit, ready, cast }: Tools, x: number, y: number, apart: number): boolean {
  if (!ready('W')) return false;
  const lamps = lampsOf(world, unit);
  if (lamps.some((lamp) => hypot(lamp.x - x, lamp.y - y) < apart)) return false;
  return cast('W', x, y);
}

const isLit = (lights: readonly Unit[], { x, y }: Unit) =>
  lights.some((spot) => hypot(spot.x - x, spot.y - y) < FESTIVAL);

export const oonaProfile: Profile = {
  ...presetOf('oona'),
  kind: 'enchanter',
  spacing: 7.6,
  reach: 9,
  skills: ['Q', 'E', 'W'],
  weight: { Q: 1.2 },
  hold: { R: 0.4 },
  fight(moment) {
    const { world, unit, foe, gap, friends, foes, ready } = moment;
    if (ready('R')) {
      const lights = [unit, ...lampsOf(world, unit)];
      const hurt = friends.filter(
        (friend) => friend.health < friend.stats.health * 0.5 && isLit(lights, friend),
      );
      const blinded = foes.filter((other) => isLit(lights, other)).length;
      if (hurt.length + blinded * 0.7 >= 2 && moment.cast('R', unit.x, unit.y)) return true;
    }
    if (ready('Q') && gap < 12 && flicker(moment)) return true;
    // Light where the others fight, for the shield and the festival.
    const { x, y } = friends.find((friend) => friend !== unit) ?? unit;
    return gap < 10 && light(moment, (x + foe.x) / 2, (y + foe.y) / 2, 5);
  },
  poke(moment) {
    const { unit, gap, ready } = moment;
    if (unit.mana < unit.stats.mana * 0.45 || !ready('Q') || gap > 12) return false;
    return flicker(moment);
  },
  flee(moment) {
    const { unit, gap, ready, cast, dirX, dirY } = moment;
    if (gap < 9 && ready('Q') && flicker(moment)) return true;
    if (gap < 7 && ready('E') && cast('E', unit.x, unit.y, unit)) return true;
    return gap < 9 && light(moment, unit.x - dirX * 5, unit.y - dirY * 5, 6);
  },
  clear({ unit, foe, gap, ready, cast }) {
    if (unit.mana < unit.stats.mana * 0.6 || gap > 8.5) return false;
    return ready('Q') && cast('Q', foe.x, foe.y);
  },
  help({ unit, ready, cast }, friend, need) {
    if (need < 0.32 || !ready('E')) return false;
    if (hypot(friend.x - unit.x, friend.y - unit.y) > 8) return false;
    return cast('E', friend.x, friend.y, friend);
  },
  prepare(tools, x, y) {
    const { world, unit } = tools;
    if (unit.mana < unit.stats.mana * 0.5) return false;
    const lamps = lampsOf(world, unit);
    const close = lamps.filter((lamp) => hypot(lamp.x - x, lamp.y - y) < LINK * 1.5);
    if (close.length >= 3) return false;
    // The next one stands within reach of the last one, so that a line joins them.
    const last = close[close.length - 1];
    const back = unit.team === 0 ? -1 : 1;
    const spot = last ? { x: last.x + back * 6.5, y: last.y + (last.y > 0 ? -1.5 : 1.5) } : { x, y };
    if (hypot(spot.x - unit.x, spot.y - unit.y) > 7.5) return false;
    return light(tools, spot.x, spot.y, 4.5);
  },
};
