import type { ItemGroup, ItemTag } from '../../../sim/core/items.ts';

export interface ItemText {
  name: string;
  /** What it does by itself. Numbers come from the effect. */
  body?: string;
  /** Id of the badge it hands out, whose numbers the texts may use as well. */
  badge?: string;
  /** What its key does. Numbers come from the active ability. */
  use?: string;
}

export const itemGroups: Record<ItemGroup, string> = {
  starter: 'To begin with',
  consumable: 'Used up',
  boots: 'Boots',
  component: 'Parts',
  finished: 'Finished',
};

export const itemTags: Record<ItemTag, string> = {
  attack: 'Attack',
  speed: 'Speed',
  crit: 'Critical hits',
  power: 'Power',
  mana: 'Mana',
  haste: 'Haste',
  health: 'Health',
  defence: 'Defence',
  support: 'For the team',
};

const WOUND = 'reduce the healing of champions by {strength%} for {seconds} s';

export const items: Record<string, ItemText> = {
  apprentice_blade: { name: 'Apprentice Blade' },
  cracked_prism: { name: 'Cracked Prism', body: 'Every last hit gives back {mana} mana.' },
  dented_shield: { name: 'Dented Shield', body: 'Attacks of champions deal {block} less damage to you.' },
  trackers_knife: {
    name: 'Tracker’s Knife',
    body: 'You deal {damage%} more damage to monsters, and more with every camp you clear, up to {most%}. A part of it, {heal%}, heals you, and you recover between camps.',
  },
  wayfarers_satchel: {
    name: 'Wayfarer’s Satchel',
    body: 'When a friend nearby gets a last hit, you earn {gold} gold. After {growAt} gold the satchel grows by itself, twice.',
  },
  wayfarers_satchel_2: {
    name: 'Wayfarer’s Satchel, half full',
    body: 'When a friend nearby gets a last hit, you earn {gold} gold. After {growAt} gold the satchel grows once more.',
  },
  wayfarers_satchel_3: {
    name: 'Wayfarer’s Satchel, full',
    body: 'When a friend nearby gets a last hit, you earn {gold} gold.',
  },
  glowroot: { name: 'Glowroot', use: 'Eat it to heal for {duration} s.' },
  snuffer: {
    name: 'Snuffer',
    use: 'Put it down for {duration} s. Around it, enemy Lanterns go dark and become visible, and nobody can hide.',
  },

  worn_boots: { name: 'Worn Boots' },
  drillmaster_boots: { name: 'Drillmaster Boots', body: 'Attacks deal {taken!} less damage to you.' },
  pilgrim_boots: { name: 'Pilgrim Boots' },
  scribes_slippers: { name: 'Scribe’s Slippers' },
  fletchers_boots: { name: 'Fletcher’s Boots' },
  ghostmarch_boots: { name: 'Ghostmarch Boots' },

  whetted_shard: { name: 'Whetted Shard' },
  heavy_maul_head: { name: 'Heavy Maul Head' },
  splitwood_limb: { name: 'Splitwood Limb' },
  keen_eyeglass: { name: 'Keen Eyeglass' },
  barbed_tooth: { name: 'Barbed Tooth' },
  piercers_awl: { name: 'Piercer’s Awl' },
  tallow_wand: { name: 'Tallow Wand' },
  prism_core: { name: 'Prism Core' },
  ink_phial: { name: 'Ink Phial' },
  metronome: { name: 'Metronome' },
  hide_wrap: { name: 'Hide Wrap' },
  plated_vest: { name: 'Plated Vest' },
  woven_charm: { name: 'Woven Charm' },
  veil_cloth: { name: 'Veil Cloth' },
  ox_heart: { name: 'Ox Heart' },
  giants_rib: { name: 'Giant’s Rib' },
  healers_thread: { name: 'Healer’s Thread' },
  quick_buckle: { name: 'Quick Buckle' },
  rusted_pin: {
    name: 'Rusted Pin',
    body: `Once every {every} s your damage will ${WOUND}. Its upgrades do it with every fitting hit.`,
  },

  sunsplitter: {
    name: 'Sunsplitter',
    body: 'Every critical hit opens a crack for {duration} s, up to five. Each crack lets your critical hits deal {perCrack%} more to that target.',
  },
  weathervane: {
    name: 'Weathervane',
    body: 'Turning sharply in a fight stores wind: {perTurn%} move speed per turn for {duration} s, up to {most} times.',
  },
  splinterstring: {
    name: 'Splinterstring',
    body: 'Every {every}rd attack flies on through the target and deals {share%} of your Attack to everyone behind it.',
  },
  tallymark_bow: {
    name: 'Tallymark Bow',
    body: 'Counts your attacks on a target. The fifth one repeats {share%} of all damage counted so far.',
  },
  red_thread: {
    name: 'Red Thread',
    body: 'Healing you do not need is wound up: up to {most} and {perLevel} per level. Under {below%} health it becomes a shield for {shield} s.',
  },
  wallbreaker_bolt: { name: 'Wallbreaker Bolt' },
  last_lamp: {
    name: 'Last Lamp',
    body: 'Falling under {below%} health lights the lamp for {duration} s: {lifesteal%} more lifesteal, and hidden enemies nearby are seen. Once every {pause} s.',
  },
  rust_nail_arrow: { name: 'Rust-Nail Arrow', body: `Your attacks ${WOUND}.` },

  quarrels_end: {
    name: 'Quarrel’s End',
    body: 'The longer you keep hurting champions, the more damage you deal to them: up to {most%} after {build} s.',
  },
  twin_verdict: {
    name: 'Twin Verdict',
    body: 'After an ability your next attack strikes twice, for {first%} and {second%} of the damage.',
  },
  butchers_almanac: {
    name: 'Butcher’s Almanac',
    body: 'Hits on a champion mark pages. With six pages your next ability strips {armor%} of the Armor for {strip} s.',
    badge: 'debuff.stripped',
  },
  second_wind_harness: {
    name: 'Second Wind Harness',
    body: 'Losing {loss%} of your health within {within} s gives you {speed%} speed and {taken!} less damage taken for {duration} s. Once every {pause} s.',
    badge: 'buff.second_wind',
  },
  hollow_needle: {
    name: 'Hollow Needle',
    body: 'The first hit out of brush or stealth deals {damage} and {share%} of your Attack on top, and slows by {slow%}. Once every {pause} s.',
  },
  cutpurse_gloves: {
    name: 'Cutpurse Gloves',
    body: 'Every takedown gives back {refund%} of the cooldown of your ultimate.',
  },
  quiet_knife: { name: 'Quiet Knife', body: 'Every takedown hides you for {stealth} s.' },
  gravediggers_spade: {
    name: 'Gravedigger’s Spade',
    body: `Your physical damage will ${WOUND}. Under {below%} health it is {deep%}.`,
  },

  crown_of_noon: {
    name: 'Crown of Noon',
    body: 'Your Power climbs while no champion hits you, by up to {most%} after {climb} s.',
  },
  slowburn_censer: {
    name: 'Slowburn Censer',
    body: 'Area abilities leave embers for {duration} s. They deal {damage} and {share%} of your Power every {every} s.',
  },
  struck_tuning_fork: {
    name: 'Struck Tuning Fork',
    body: 'Use three different abilities within {within} s and the third one is {larger%} larger.',
  },
  rimeglass: {
    name: 'Rimeglass',
    body: 'Hitting a slowed enemy makes its dashes {shorter%} shorter for {duration} s.',
  },
  cleanlight_lens: { name: 'Cleanlight Lens' },
  folding_screen: {
    name: 'Folding Screen',
    use: 'Unfold it in front of you for {duration} s. Shots stop at it, but you cannot move.',
  },
  tidal_ledger: { name: 'Tidal Ledger', body: 'Mana you spend heals you for {share%} of it.' },
  wormwood_vial: { name: 'Wormwood Vial', body: `Your magic abilities ${WOUND}.` },

  bramblecoat: {
    name: 'Bramblecoat',
    body: 'Every {every}th hit you take bursts into thorns: {damage} and {share%} of your health as damage around you, and a slow of {slow%}.',
  },
  kilnwork_plate: {
    name: 'Kilnwork Plate',
    body: 'Stores {stored%} of the damage you take as heat. When you stop an enemy with an ability, the heat goes off as damage.',
  },
  quietus_mantle: {
    name: 'Quietus Mantle',
    body: 'Once every {pause} s, whatever stops you lasts {shorter%} shorter, and its caster is slowed by {slow%}.',
  },
  iron_choir: {
    name: 'Iron Choir',
    body: '{each} Armor and Resist for every enemy champion nearby.',
  },
  millstone: {
    name: 'Millstone',
    body: 'Enemies near you are slowed by {slow%} right after they dash or blink.',
  },
  oxblood_heart: {
    name: 'Oxblood Heart',
    body: '{share%} of all healing you receive also reaches the closest hurt friend.',
  },
  thistle_collar: {
    name: 'Thistle Collar',
    body: 'Whoever attacks you takes {damage} and {share%} of your Armor as damage. It will also reduce their healing by {strength%} for {seconds} s.',
  },

  shared_umbrella: {
    name: 'Shared Umbrella',
    use: 'Open it for {duration} s. Friends under it take {taken!} less damage from area attacks.',
    badge: 'buff.umbrella',
  },
  lullaby_chain: {
    name: 'Lullaby Chain',
    body: 'Your heals and shields leave {notes} notes on a friend for {duration} s: the next attacks deal extra magic damage and give you mana.',
  },
  pilgrims_kettle: {
    name: 'Pilgrim’s Kettle',
    use: 'Put it down for {duration} s. Up to {cups} friends can drink once and heal {heal} and {perLevel} per level.',
  },
  tether_knot: {
    name: 'Tether Knot',
    use: 'Tie yourself to a friend. When one of you is stopped by an enemy, the other one runs {speed%} faster.',
    badge: 'buff.tether',
  },
  marchers_drum: {
    name: 'Marcher’s Drum',
    use: 'Beat it for {duration} s. Friends who walk the same way as you are up to {speed%} faster.',
    badge: 'buff.drum',
  },
};
