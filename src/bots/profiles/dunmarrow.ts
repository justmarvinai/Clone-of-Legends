import { barrowsOf } from '../../content/champions/dunmarrow/barrows.ts';
import { presetOf } from '../../content/champions/presets.ts';
import { hypot } from '../../sim/core/math.ts';
import type { Profile } from './profile.ts';

/** Seconds until the column from his feet arrives. */
const march = (gap: number) => 0.25 + gap / 13;

export const dunmarrowProfile: Profile = {
  ...presetOf('dunmarrow'),
  kind: 'tank',
  spacing: 1,
  reach: 8,
  skills: ['Q', 'W', 'E'],
  weight: { W: 1.4, R: 1.3 },
  hold: { R: 0.8 },
  fight({ world, unit, foe, gap, foes, chances, finesse, ready, cast, ahead, dirX, dirY }) {
    const big = foes.length > 1 || foe.health > foe.stats.health * 0.3;
    // The ring goes a little behind the foe, so that the way home leads through it.
    if (gap < 8.5 && big && chances > 0.42 && ready('R')) {
      if (cast('R', foe.x + dirX * 1.6, foe.y + dirY * 1.6)) return true;
    }
    if (gap < 10 && ready('W') && (finesse === 0 || gap > 3 || barrowsOf(world, unit).length > 0)) {
      const { x, y } = ahead(march(gap));
      if (cast('W', x, y)) return true;
    }
    if (gap < 9 && (gap > 3.5 || world.time - unit.lastDamagedAt < 0.5) && ready('E')) {
      if (cast('E', unit.x, unit.y)) return true;
    }
    if (gap > 6 || !ready('Q')) return false;
    const { x, y } = ahead(0.3);
    return cast('Q', x, y);
  },
  poke({ unit, gap, ready, cast, ahead }) {
    if (unit.mana < unit.stats.mana * 0.5) return false;
    if (gap < 5.8 && ready('Q')) {
      const { x, y } = ahead(0.3);
      if (cast('Q', x, y)) return true;
    }
    if (gap > 8 || unit.mana < unit.stats.mana * 0.7 || !ready('W')) return false;
    const { x, y } = ahead(march(gap));
    return cast('W', x, y);
  },
  flee({ unit, foe, gap, ready, cast }) {
    if (gap < 9 && ready('E') && cast('E', unit.x, unit.y)) return true;
    return gap < 8 && ready('W') && cast('W', foe.x, foe.y);
  },
  clear({ unit, foe, gap, ready, cast }) {
    if (unit.mana < unit.stats.mana * 0.2) return false;
    if (gap < 5.5 && ready('Q') && cast('Q', foe.x, foe.y)) return true;
    if (foe.def.kind !== 'monster' && unit.mana < unit.stats.mana * 0.5) return false;
    if (gap < 9 && ready('W') && cast('W', foe.x, foe.y)) return true;
    return foe.def.kind === 'monster' && gap < 3.5 && ready('E') && cast('E', unit.x, unit.y);
  },
  evade: ({ unit, ready, cast }) => ready('E') && cast('E', unit.x, unit.y),
  // The dead help friends who fight within their reach, even when he comes too late himself.
  help({ world, unit, ready, cast }, friend, need) {
    if (friend === unit || need < 0.3 || !ready('W')) return false;
    const foe = world.units.find(
      ({ alive, team, def, seen, x, y }) =>
        alive &&
        def.kind === 'champion' &&
        team !== unit.team &&
        seen[unit.team] &&
        hypot(x - friend.x, y - friend.y) < 5 &&
        hypot(x - unit.x, y - unit.y) < 10,
    );
    return foe !== undefined && cast('W', foe.x, foe.y);
  },
};
