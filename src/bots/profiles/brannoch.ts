import { presetOf } from '../../content/champions/presets.ts';
import { abilityIn } from '../../sim/core/unit.ts';
import type { Profile } from './profile.ts';

const BRACED = 1;

export const brannochProfile: Profile = {
  ...presetOf('brannoch'),
  kind: 'tank',
  spacing: 1,
  reach: 7.5,
  skills: ['Q', 'E', 'W'],
  weight: { W: 0.8 },
  hold: { E: 0.7, R: 1 },
  fight({ world, unit, foe, gap, foes, dirX, dirY, chances, finesse, ready, cast }) {
    if (unit.stance === BRACED) {
      // Lets go of the stored blows when somebody stands close, or just before the time runs out.
      const ending = unit.memory.braceUntil - world.time < 0.5;
      const full = finesse > 1 ? unit.memory.stored > 160 : unit.memory.stored > 80;
      if ((gap < 4.4 && full) || ending) return cast('W', foe.x, foe.y);
      return true;
    }
    const big = foes.length > 1 || foe.health > foe.stats.health * 0.35;
    if (gap < 8.5 && big && chances > 0.42 && ready('R') && cast('R', foe.x, foe.y)) return true;
    // The gate goes behind the enemy, then the shoulder pushes them against it.
    if (gap < 5 && ready('Q') && cast('Q', foe.x + dirX * 1.4, foe.y + dirY * 1.4)) return true;
    const gateWaits = finesse === 0 || (abilityIn(unit, 'Q')?.readyAt ?? 0) > world.time;
    if (gap < 6.8 && (gateWaits || gap > 5) && ready('E') && cast('E', foe.x, foe.y)) return true;
    return gap < 5 && world.time - unit.lastDamagedAt < 0.5 && ready('W') && cast('W', foe.x, foe.y);
  },
  poke({ unit, foe, gap, ready, cast, dirX, dirY }) {
    if (unit.mana < unit.stats.mana * 0.55 || gap > 4.8 || !ready('Q')) return false;
    return cast('Q', foe.x + dirX, foe.y + dirY);
  },
  flee({ foe, gap, unit, ready, cast, dirX, dirY }) {
    if (unit.stance === BRACED) return gap < 4 ? cast('W', foe.x, foe.y) : false;
    // A door between himself and the hunter.
    if (gap < 7 && ready('Q') && cast('Q', unit.x + dirX * 1.6, unit.y + dirY * 1.6)) return true;
    return ready('E') && gap < 9 && cast('E', unit.x - dirX * 6, unit.y - dirY * 6);
  },
  clear({ world, unit, foe, gap, ready, cast }) {
    if (unit.stance === BRACED)
      return unit.memory.braceUntil - world.time < 0.5 ? cast('W', foe.x, foe.y) : true;
    if (unit.mana < unit.stats.mana * 0.4 || gap > 4.5) return false;
    if (ready('Q') && cast('Q', foe.x, foe.y)) return true;
    return foe.def.kind === 'monster' && ready('E') && cast('E', foe.x, foe.y);
  },
  evade: ({ unit, ready, cast }, x, y) => ready('W') && cast('W', unit.x - x * 3, unit.y - y * 3),
};
