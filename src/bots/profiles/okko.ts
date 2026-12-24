import { MOST_STEAM, steamOf } from '../../content/champions/okko/steam.ts';
import { presetOf } from '../../content/champions/presets.ts';
import { atRank } from '../../sim/core/defs.ts';
import { abilityIn } from '../../sim/core/unit.ts';
import type { Profile } from './profile.ts';

export const okkoProfile: Profile = {
  ...presetOf('okko'),
  kind: 'marksman',
  spacing: 5.8,
  reach: 7.5,
  skills: ['Q', 'E', 'W'],
  weight: { Q: 4, E: 0.8 },
  hold: {},
  punch(unit, slot, rank) {
    if (slot !== 'R') return undefined;
    const { values } = abilityIn(unit, 'R')!.def;
    const faster = atRank(values.attackSpeed, rank) + 0.3;
    return unit.stats.attack * unit.stats.attackSpeed * faster * atRank(values.duration, rank);
  },
  fight({ world, unit, foe, gap, foes, chances, finesse, ready, cast }) {
    const reach = unit.stats.range + unit.def.radius + foe.def.radius;
    if (gap < reach + 1 && chances > 0.4 && ready('R')) {
      if ((foes.length > 1 || foe.health > foe.stats.health * 0.35) && cast('R', unit.x, unit.y)) return true;
    }
    // With the valve open they fly, and the more steam the further. Not for somebody who is nearly down.
    const nearlyDown = foe.health < unit.stats.attack * 2.5;
    if (gap < 3.4 && !nearlyDown && ready('E')) {
      if ((finesse === 0 || steamOf(unit) >= MOST_STEAM * 0.4) && cast('E', foe.x, foe.y)) return true;
    }
    if (gap < reach && ready('Q') && cast('Q', unit.x, unit.y)) return true;
    // A wall against those who shoot, not against those who bite.
    const shooters = foes.filter(({ stats }) => stats.range > 3).length;
    const pressed = world.time - unit.lastDamagedAt < 0.6 && unit.health < unit.stats.health * 0.75;
    return pressed && gap > 3.5 && shooters > 0 && ready('W') && cast('W', foe.x, foe.y);
  },
  poke({ unit, foe, gap, ready, cast }) {
    if (unit.mana < unit.stats.mana * 0.5) return false;
    const reach = unit.stats.range + unit.def.radius + foe.def.radius;
    return gap < reach && ready('Q') && cast('Q', unit.x, unit.y);
  },
  flee({ unit, foe, gap, ready, cast }) {
    if (gap < 4.8 && ready('E') && cast('E', foe.x, foe.y)) return true;
    return gap > 4 && gap < 9 && foe.stats.range > 3 && ready('W') && unit.health < unit.stats.health * 0.5
      ? cast('W', foe.x, foe.y)
      : false;
  },
  clear({ unit, gap, foe, ready, cast }) {
    if (unit.mana < unit.stats.mana * 0.55) return false;
    if (foe.def.kind === 'monster' && gap < 7 && ready('Q')) return cast('Q', unit.x, unit.y);
    return gap < 4.2 && steamOf(unit) === 0 && ready('E') && cast('E', foe.x, foe.y);
  },
  // Too late for a step aside: up with the plate, towards where it comes from.
  evade({ unit, ready, cast }, _x, _y, from) {
    return from !== null && ready('W') && cast('W', unit.x + from.x * 2.6, unit.y + from.y * 2.6);
  },
};
