/** What a champion takes into a match and buys there, for every role. Suggestions for the player, habits for the bots. */
import type { Role } from '../../sim/core/hero.ts';
import type { Loadout } from '../../sim/core/items.ts';

/** What to buy, in order. */
export interface Build {
  start: readonly string[];
  items: readonly string[];
}

export interface Preset {
  champion: string;
  /** Where it feels at home, the best role first. */
  roles: readonly Role[];
  loadout: (role: Role) => Loadout;
  build: (role: Role) => Build;
}

/** Starter for everybody who does not farm the lane. */
const STARTER: Partial<Record<Role, string>> = { wild: 'trackers_knife', support: 'wayfarers_satchel' };

const juno: Preset = {
  champion: 'juno',
  roles: ['low', 'mid'],
  loadout: (role) => ({
    talismans: ['blink', role === 'wild' ? 'brand' : role === 'mid' ? 'cinder_trail' : 'stoneskin'],
    oaths: ['long_blade', 'coin_purse', 'last_word'],
  }),
  build: (role) => ({
    start: [STARTER[role] ?? 'apprentice_blade', 'glowroot'],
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
};

const SHELTER = [
  'worn_boots',
  'shared_umbrella',
  'drillmaster_boots',
  'pilgrims_kettle',
  'iron_choir',
  'millstone',
  'quietus_mantle',
];

const brannoch: Preset = {
  champion: 'brannoch',
  roles: ['support', 'high', 'wild'],
  loadout: (role) => ({
    talismans: [
      'blink',
      role === 'wild'
        ? 'brand'
        : role === 'support'
          ? 'shared_breath'
          : role === 'low'
            ? 'stoneskin'
            : 'waygate',
    ],
    oaths: ['last_wall', role === 'support' ? 'night_watch' : 'hearthbread', 'unbowed'],
  }),
  build: (role) => ({
    start: [STARTER[role] ?? 'dented_shield', 'glowroot'],
    items:
      role === 'support'
        ? SHELTER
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
};

const presets: readonly Preset[] = [juno, brannoch];

export function presetOf(champion: string): Preset {
  const preset = presets.find((candidate) => candidate.champion === champion);
  if (!preset) throw new Error(`No preset for ${champion}`);
  return preset;
}
