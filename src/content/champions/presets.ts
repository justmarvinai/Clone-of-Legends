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

const ysolde: Preset = {
  champion: 'ysolde',
  roles: ['high', 'wild'],
  loadout: (role) => ({
    talismans: ['blink', role === 'wild' ? 'brand' : role === 'high' ? 'waygate' : 'stoneskin'],
    oaths: ['long_blade', 'unbowed', 'last_word'],
  }),
  build: (role) => ({
    start: [STARTER[role] ?? 'apprentice_blade', 'glowroot'],
    items: [
      'worn_boots',
      'quarrels_end',
      'drillmaster_boots',
      'twin_verdict',
      'butchers_almanac',
      'second_wind_harness',
      'gravediggers_spade',
    ],
  }),
};

const kessrith: Preset = {
  champion: 'kessrith',
  roles: ['wild', 'high'],
  loadout: (role) => ({
    talismans: ['blink', role === 'wild' ? 'brand' : 'cinder_trail'],
    oaths: ['red_harvest', 'second_helping', 'last_word'],
  }),
  build: (role) => ({
    start: [STARTER[role] ?? 'apprentice_blade', 'glowroot'],
    items: [
      'worn_boots',
      'quiet_knife',
      'ghostmarch_boots',
      'cutpurse_gloves',
      'hollow_needle',
      'second_wind_harness',
      'gravediggers_spade',
    ],
  }),
};

const vespera: Preset = {
  champion: 'vespera',
  roles: ['mid', 'support'],
  loadout: (role) => ({
    talismans: ['blink', role === 'support' ? 'shared_breath' : 'cinder_trail'],
    oaths: ['struck_match', 'deep_well', 'slow_bloom'],
  }),
  build: (role) => ({
    start: [STARTER[role] ?? 'cracked_prism', 'glowroot'],
    items: [
      'worn_boots',
      'struck_tuning_fork',
      'scribes_slippers',
      'crown_of_noon',
      'cleanlight_lens',
      'slowburn_censer',
      'folding_screen',
    ],
  }),
};

const oona: Preset = {
  champion: 'oona',
  roles: ['support', 'mid'],
  loadout: (role) => ({
    talismans: ['blink', role === 'mid' ? 'cinder_trail' : 'shared_breath'],
    oaths: ['open_hand', role === 'mid' ? 'deep_well' : 'night_watch', 'slow_bloom'],
  }),
  build: (role) => ({
    start: [STARTER[role] ?? 'cracked_prism', 'glowroot'],
    items:
      role === 'support'
        ? [
            'worn_boots',
            'lullaby_chain',
            'scribes_slippers',
            'pilgrims_kettle',
            'marchers_drum',
            'tidal_ledger',
            'crown_of_noon',
          ]
        : [
            'worn_boots',
            'tidal_ledger',
            'scribes_slippers',
            'lullaby_chain',
            'crown_of_noon',
            'cleanlight_lens',
            'slowburn_censer',
          ],
  }),
};

const dunmarrow: Preset = {
  champion: 'dunmarrow',
  roles: ['wild', 'high'],
  loadout: (role) => ({
    talismans: ['blink', role === 'wild' ? 'brand' : role === 'support' ? 'shared_breath' : 'waygate'],
    oaths: ['last_wall', role === 'wild' ? 'second_helping' : 'hearthbread', 'unbowed'],
  }),
  build: (role) => ({
    start: [STARTER[role] ?? 'dented_shield', 'glowroot'],
    items: [
      'worn_boots',
      'kilnwork_plate',
      'drillmaster_boots',
      'bramblecoat',
      'quietus_mantle',
      'iron_choir',
      'oxblood_heart',
    ],
  }),
};

const nim: Preset = {
  champion: 'nim',
  roles: ['mid', 'support'],
  loadout: (role) => ({
    talismans: ['blink', role === 'support' ? 'shared_breath' : 'cinder_trail'],
    oaths: ['struck_match', 'deep_well', 'last_word'],
  }),
  build: (role) => ({
    start: [STARTER[role] ?? 'cracked_prism', 'glowroot'],
    items: [
      'worn_boots',
      'struck_tuning_fork',
      'scribes_slippers',
      'rimeglass',
      'cleanlight_lens',
      'crown_of_noon',
      'folding_screen',
    ],
  }),
};

const okko: Preset = {
  champion: 'okko',
  roles: ['low', 'mid'],
  loadout: (role) => ({
    talismans: ['blink', role === 'wild' ? 'brand' : role === 'mid' ? 'cinder_trail' : 'stoneskin'],
    oaths: ['long_blade', 'coin_purse', 'last_word'],
  }),
  build: (role) => ({
    start: [STARTER[role] ?? 'apprentice_blade', 'glowroot'],
    items: [
      'worn_boots',
      'tallymark_bow',
      'fletchers_boots',
      'weathervane',
      'sunsplitter',
      'wallbreaker_bolt',
      'last_lamp',
    ],
  }),
};

const bastian: Preset = {
  champion: 'bastian',
  roles: ['support', 'high'],
  loadout: (role) => ({
    talismans: ['blink', role === 'support' ? 'shared_breath' : role === 'wild' ? 'brand' : 'waygate'],
    oaths: ['last_wall', role === 'support' ? 'night_watch' : 'hearthbread', 'unbowed'],
  }),
  build: (role) => ({
    start: [STARTER[role] ?? 'dented_shield', 'glowroot'],
    items:
      role === 'support'
        ? [
            'worn_boots',
            'marchers_drum',
            'pilgrim_boots',
            'shared_umbrella',
            'tether_knot',
            'iron_choir',
            'quietus_mantle',
          ]
        : [
            'worn_boots',
            'thistle_collar',
            'pilgrim_boots',
            'kilnwork_plate',
            'iron_choir',
            'quietus_mantle',
            'oxblood_heart',
          ],
  }),
};

const presets: readonly Preset[] = [
  juno,
  brannoch,
  ysolde,
  kessrith,
  vespera,
  oona,
  dunmarrow,
  nim,
  okko,
  bastian,
];

export function presetOf(champion: string): Preset {
  const preset = presets.find((candidate) => candidate.champion === champion);
  if (!preset) throw new Error(`No preset for ${champion}`);
  return preset;
}
