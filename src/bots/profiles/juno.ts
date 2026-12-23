import type { Profile } from './profile.ts';

export const junoProfile: Profile = {
  champion: 'juno',
  roles: ['low', 'mid'],
  spacing: 7.2,
  skills: ['Q', 'E', 'W'],
  loadout: (role) => ({
    talismans: ['blink', role === 'mid' ? 'cinder_trail' : 'stoneskin'],
    oaths: ['long_blade', 'coin_purse', 'last_word'],
  }),
  build: () => ({
    start: ['apprentice_blade', 'glowroot'],
    items: [
      'worn_boots',
      'splinterstring',
      'fletchers_boots',
      'sunsplitter',
      'wallbreaker_bolt',
      'red_thread',
      'last_lamp',
    ],
  }),
  fight({ unit, foe, gap, foes, chances, ready, cast, ahead, dirX, dirY }) {
    const low = foe.health / foe.stats.health;
    const close = gap < 4;
    if (close && ready('E') && cast('E', foe.x, foe.y)) return true;
    // The long shot needs a second, so it is for those who run or fight somebody else.
    if (gap > 6 && gap < 26 && low < 0.45 && ready('R')) {
      const { x, y } = ahead(1.1);
      if (cast('R', x, y)) return true;
    }
    if (gap < 10 && ready('Q')) {
      const { x, y } = ahead(0.2 + gap / 46);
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
    const { x, y } = ahead(0.2 + gap / 46);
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
};
