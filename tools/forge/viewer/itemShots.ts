import type { Brush } from './brush.ts';
import type { Shot } from './shots.ts';

/** The colour behind an item tells what it is for. */
const BACKDROPS = {
  attack: ['#9c4a30', '#54211d', '#1c0c10'],
  power: ['#6d50ae', '#382868', '#130c27'],
  defence: ['#6d8570', '#354a41', '#101816'],
  support: ['#3a9489', '#19555a', '#091c21'],
  boots: ['#ad8038', '#6b451c', '#20140b'],
  consumable: ['#4a7fb8', '#234579', '#0b142a'],
} satisfies Record<string, Shot['backdrop']>;

/** Colour of the soft light behind the thing. */
const HALOS: Record<keyof typeof BACKDROPS, string> = {
  attack: '#ff9a50',
  power: '#b58aff',
  defence: '#c8e0a8',
  support: '#7af0dc',
  boots: '#ffd27a',
  consumable: '#9ad0ff',
};

interface Look {
  around?: number;
  above?: number;
  roll?: number;
  fit?: number;
  front?: (brush: Brush) => void;
  behind?: (brush: Brush) => void;
}

const list: Record<keyof typeof BACKDROPS, Record<string, Look>> = {
  attack: {
    apprentice_blade: {},
    trackers_knife: {},
    whetted_shard: {},
    heavy_maul_head: {},
    splitwood_limb: {},
    keen_eyeglass: {},
    barbed_tooth: {},
    piercers_awl: {},
    rusted_pin: {},
    sunsplitter: {},
    weathervane: {},
    splinterstring: {},
    tallymark_bow: {},
    red_thread: {},
    wallbreaker_bolt: {},
    last_lamp: {},
    quarrels_end: {},
    twin_verdict: {},
    butchers_almanac: {},
    second_wind_harness: {},
    hollow_needle: {},
    cutpurse_gloves: {},
    quiet_knife: {},
    rust_nail_arrow: {},
    gravediggers_spade: {},
  },
  power: {
    cracked_prism: {
      behind: (b) => b.streak(0, 0.36, 0.42, 0.52, 0.05, '#ffffff', 0.9),
      front: (b) => {
        b.streak(1, 0.5, 0.62, 0.5, 0.05, '#ff6a5a', 0.4);
        b.streak(1, 0.62, 0.64, 0.56, 0.05, '#ffd45a', 0.4);
        b.streak(1, 0.75, 0.66, 0.62, 0.05, '#5ad0ff', 0.4);
      },
    },
    tallow_wand: {},
    prism_core: {},
    ink_phial: {},
    crown_of_noon: {},
    slowburn_censer: {},
    struck_tuning_fork: {},
    rimeglass: {},
    cleanlight_lens: {},
    folding_screen: {},
    tidal_ledger: {},
    wormwood_vial: {},
  },
  defence: {
    dented_shield: {},
    hide_wrap: {},
    plated_vest: {},
    woven_charm: {},
    veil_cloth: {},
    ox_heart: {},
    giants_rib: {},
    bramblecoat: {},
    kilnwork_plate: {},
    quietus_mantle: {},
    iron_choir: {},
    millstone: {},
    oxblood_heart: {},
    thistle_collar: {},
  },
  support: {
    wayfarers_satchel: {},
    metronome: {},
    healers_thread: {},
    shared_umbrella: {},
    lullaby_chain: {},
    pilgrims_kettle: {},
    tether_knot: {},
    marchers_drum: {},
  },
  boots: {
    worn_boots: {},
    drillmaster_boots: {},
    pilgrim_boots: {},
    scribes_slippers: {},
    fletchers_boots: {},
    ghostmarch_boots: {},
    quick_buckle: {
      behind: (b) => {
        for (const y of [0.24, 0.4, 0.62, 0.78]) b.streak(0, y, 0.4, y - 0.03, 0.04, '#ffe0a0', 0.6);
      },
    },
  },
  consumable: {
    glowroot: {},
    lantern_charge: {},
    snuffer: {},
  },
};

/** Oaths are coins: brass for the majors, silver for the minors. */
const majors = ['long_blade', 'struck_match', 'last_wall', 'open_hand', 'red_harvest', 'patient_eye'];
const minors = [
  'hearthbread',
  'second_helping',
  'coin_purse',
  'stonebreaker',
  'night_watch',
  'unbowed',
  'slow_bloom',
  'deep_well',
  'fleet_foot',
  'thick_skin',
  'last_word',
  'tinker',
];

const coin = (id: string, backdrop: Shot['backdrop']): [string, Shot] => [
  `oath_${id}`,
  {
    models: [{ asset: `oath_${id}` }],
    camera: { around: -7, above: 9, fit: 0.93 },
    backdrop,
    light: [-0.55, 0.7, 0.55],
  },
];

export const oathShots: Record<string, Shot> = Object.fromEntries([
  ...majors.map((id) => coin(id, ['#a8703a', '#4a2a22', '#170d10'])),
  ...minors.map((id) => coin(id, ['#6a7aa0', '#2c3450', '#0e111e'])),
]);

export const itemShots: Record<string, Shot> = Object.fromEntries(
  Object.entries(list).flatMap(([category, items]) =>
    Object.entries(items).map(([id, look]) => {
      const kind = category as keyof typeof BACKDROPS;
      const { around = 0, above = 14, roll, fit = 0.86, behind, front } = look;
      const shot: Shot = {
        models: [{ asset: `item_${id}` }],
        camera: { around, above, roll, fit },
        backdrop: BACKDROPS[kind],
        light: [-0.55, 0.7, 0.55],
        behind: (brush) => {
          brush.glow(0.5, 0.48, 0.46, HALOS[kind], 0.36);
          behind?.(brush);
        },
        front,
      };
      return [`item_${id}`, shot];
    }),
  ),
);
