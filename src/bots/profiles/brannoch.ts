import { abilityIn } from '../../sim/core/unit.ts';
import type { Profile } from './profile.ts';

const BRACED = 1;

export const brannochProfile: Profile = {
  champion: 'brannoch',
  roles: ['high', 'wild', 'support'],
  spacing: 1,
  skills: ['Q', 'E', 'W'],
  loadout: (role) => ({
    talismans:
      role === 'wild' ? ['blink', 'brand'] : ['blink', role === 'support' ? 'shared_breath' : 'waygate'],
    oaths: ['last_wall', role === 'support' ? 'night_watch' : 'hearthbread', 'unbowed'],
  }),
  build: (role) => ({
    start: [
      role === 'wild' ? 'trackers_knife' : role === 'support' ? 'wayfarers_satchel' : 'dented_shield',
      'glowroot',
    ],
    items:
      role === 'support'
        ? [
            'worn_boots',
            'shared_umbrella',
            'drillmaster_boots',
            'pilgrims_kettle',
            'iron_choir',
            'millstone',
            'quietus_mantle',
          ]
        : [
            'worn_boots',
            role === 'wild' ? 'bramblecoat' : 'kilnwork_plate',
            'pilgrim_boots',
            role === 'wild' ? 'kilnwork_plate' : 'thistle_collar',
            'iron_choir',
            'quietus_mantle',
            'oxblood_heart',
          ],
  }),
  fight({ world, unit, foe, gap, foes, dirX, dirY, chances, ready, cast }) {
    if (unit.stance === BRACED) {
      // Lets go of the stored blows when somebody stands close, or just before the time runs out.
      const ending = unit.memory.braceUntil - world.time < 0.5;
      if ((gap < 4.4 && unit.memory.stored > 80) || ending) return cast('W', foe.x, foe.y);
      return true;
    }
    const big = foes.length > 1 || foe.health > foe.stats.health * 0.35;
    if (gap < 8.5 && big && chances > 0.42 && ready('R') && cast('R', foe.x, foe.y)) return true;
    // The gate goes behind the enemy, then the shoulder pushes them against it.
    if (gap < 5 && ready('Q') && cast('Q', foe.x + dirX * 1.4, foe.y + dirY * 1.4)) return true;
    const gateWaits = (abilityIn(unit, 'Q')?.readyAt ?? 0) <= world.time;
    if (gap < 6.8 && !gateWaits && ready('E') && cast('E', foe.x, foe.y)) return true;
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
};
