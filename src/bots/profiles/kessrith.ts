import { presetOf } from '../../content/champions/presets.ts';
import { readMark } from '../../sim/core/marks.ts';
import { hypot } from '../../sim/core/math.ts';
import type { Profile } from './profile.ts';

const SNUFFED = 1;
const glows = (marks: number) => readMark(marks, 'glow') > 0;

export const kessrithProfile: Profile = {
  ...presetOf('kessrith'),
  kind: 'assassin',
  spacing: 1,
  reach: 7,
  skills: ['Q', 'E', 'W'],
  weight: { E: 2.6, R: 4 },
  hold: { E: 0.6 },
  fight({ unit, foe, foes, gap, chances, finesse, ready, cast, ahead }) {
    const hidden = unit.stance === SNUFFED;
    // Out of reach: vanish first, then come from where nobody looks.
    if (gap > 5.8 && gap < 13 && !hidden && ready('W') && cast('W', unit.x, unit.y)) return true;
    if (hidden && gap > 5.4) return false;
    const wounded = foes.some(({ marks }) => glows(marks));
    if (gap < 7 && chances > 0.4 && (foes.length > 1 || wounded) && ready('R') && cast('R', foe.x, foe.y))
      return true;
    // The leap is for the way there and for those who run, not for somebody next to it.
    const needed = finesse === 0 || gap > 2.6 || glows(foe.marks);
    if (gap < 6.4 && needed && ready('Q') && cast('Q', foe.x, foe.y, foe)) return true;
    if (gap < 3.3 && ready('E')) {
      const { x, y } = ahead(0.22);
      if (cast('E', x, y)) return true;
    }
    return !hidden && gap < 4 && ready('W') && cast('W', unit.x, unit.y);
  },
  poke({ unit, foe, gap, chances, ready, cast }) {
    if (unit.mana < unit.stats.mana * 0.5 || chances < 0.5) return false;
    return gap < 6 && ready('Q') && cast('Q', foe.x, foe.y, foe);
  },
  flee({ unit, gap, foe, ready, cast }) {
    if (gap < 9 && ready('W') && cast('W', unit.x, unit.y)) return true;
    return gap < 3 && ready('E') && cast('E', foe.x, foe.y);
  },
  clear({ unit, foe, gap, ready, cast }) {
    if (unit.mana < unit.stats.mana * 0.25) return false;
    if (gap < 6 && ready('Q') && cast('Q', foe.x, foe.y, foe)) return true;
    return foe.def.kind === 'monster' && gap < 3.2 && ready('E') && cast('E', foe.x, foe.y);
  },
  // Leaps are bound to a target, so it only looks for one on the other side of the danger.
  evade({ world, unit, ready, cast }, x, y) {
    if (!ready('Q')) return false;
    const goal = world.units.find((other) => {
      if (!other.alive || other.team === unit.team || other.def.kind === 'structure') return false;
      const [dx, dy] = [other.x - unit.x, other.y - unit.y];
      return other.seen[unit.team] && hypot(dx, dy) < 6 && dx * x + dy * y > 1.5;
    });
    return goal !== undefined && cast('Q', goal.x, goal.y, goal);
  },
};
