import type { Role } from '../../../sim/core/hero.ts';

interface Entry {
  name: string;
  body: string;
}

export const roles: Record<Role, { name: string; short: string; line: string }> = {
  high: { name: 'High Road', short: 'High', line: 'Alone on the ridge in the north.' },
  wild: { name: 'The Wild', short: 'Wild', line: 'Hunts monsters and ambushes the lanes.' },
  mid: { name: 'Sundial Way', short: 'Middle', line: 'Alone on the shortest road.' },
  low: { name: 'Low Road', short: 'Low', line: 'Two against two in the flooded south.' },
  support: { name: 'Companion', short: 'Company', line: 'Protects the friend on the Low Road.' },
};

export const talismans: Record<string, Entry> = {
  'talisman.blink': { name: 'Blink', body: 'Step up to {range} units through anything.' },
  'talisman.cinder_trail': {
    name: 'Cinder Trail',
    body: 'For {duration} s the ground burns wherever you walk, and you are {speed%} faster.',
  },
  'talisman.shared_breath': {
    name: 'Shared Breath',
    body: 'Heals you and the weakest friend nearby by {heal} and {perLevel} per level. Both of you are {speed%} faster for a moment.',
  },
  'talisman.stoneskin': {
    name: 'Stoneskin',
    body: 'A shield of {amount} and {perLevel} per level for {duration} s. You are {slow%} slower while it holds.',
  },
  'talisman.slipstream': {
    name: 'Slipstream',
    body: 'A lane of wind for {duration} s. Every friend in it is {speed%} faster.',
  },
  'talisman.unbind': {
    name: 'Unbind',
    body: 'Shakes off everything that stops or slows you, even while you cannot move.',
  },
  'talisman.waygate': {
    name: 'Waygate',
    body: 'After {pause} s a door opens to your tower closest to the cursor, anywhere on the map. For {duration} s your whole team can use it.',
  },
  'talisman.brand': {
    name: 'Hunter’s Brand',
    body: 'Burns a monster or minion for {damage} and {perLevel} per level, and heals you. Needed to hunt in the wild.',
  },
};

export const oaths: Record<string, Entry> = {
  long_blade: {
    name: 'Oath of the Long Blade',
    body: 'After {hits} attacks in a row on a champion you attack {speed%} faster for {duration} s.',
  },
  struck_match: {
    name: 'Oath of the Struck Match',
    body: 'Hitting a champion with two different abilities within {within} s sets off a burst. Once every {pause} s.',
  },
  last_wall: {
    name: 'Oath of the Last Wall',
    body: 'Stopping a champion hardens you for {duration} s, then a shockwave runs out. Once every {pause} s.',
  },
  open_hand: {
    name: 'Oath of the Open Hand',
    body: 'Healing or shielding a friend makes both of you {speed%} faster for {duration} s. Once every {pause} s.',
  },
  red_harvest: {
    name: 'Oath of the Red Harvest',
    body: 'Takedowns cut {cut%} off your Q, W and E cooldowns and make you {speed%} faster for {duration} s.',
  },
  patient_eye: {
    name: 'Oath of the Patient Eye',
    body: 'Hurting a champion from far away marks it for {duration} s. The next hit of a friend deals extra damage.',
  },
  hearthbread: {
    name: 'Hearthbread',
    body: 'You recover faster when nobody has hurt you for {calm} s.',
  },
  second_helping: {
    name: 'Second Helping',
    body: 'Takedowns give back {share%} of your missing health and mana.',
  },
  coin_purse: { name: 'Coin Purse', body: 'Every {every}th last hit pays {gold} gold more.' },
  stonebreaker: { name: 'Stonebreaker', body: 'You deal {bonus%} more damage to towers.' },
  night_watch: {
    name: 'Night Watch',
    body: 'Your Lanterns burn longer and see further. Breaking one pays {gold} gold more.',
  },
  unbowed: {
    name: 'Unbowed',
    body: 'Whatever stops you ends {tenacity%} sooner, and another {extra%} sooner under {below%} health.',
  },
  slow_bloom: { name: 'Slow Bloom', body: '{haste} Haste from level {level} on.' },
  deep_well: {
    name: 'Deep Well',
    body: 'Ability hits on champions deepen your mana by {each}, up to {most}.',
  },
  fleet_foot: {
    name: 'Fleet Foot',
    body: '{moveSpeed%} more move speed, and {home%} more in your own light.',
  },
  thick_skin: {
    name: 'Thick Skin',
    body: 'Attacks of champions deal {block} less damage, and {perLevel} less per level.',
  },
  last_word: {
    name: 'Last Word',
    body: 'You deal {bonus%} more damage to champions under {below%} health.',
  },
  tinker: { name: 'Tinker', body: 'Your Talismans are ready {shorter%} sooner.' },
};

export const lobby = {
  matchLine: 'Five against five. Bring down their Daywell.',
  yardLine: 'One lane, one sparring partner, no clock',
  testLine: 'Finds the best quality for this computer',
  start: 'Start the match',
  champion: 'Champion',
  role: 'Role',
  fits: 'Feels at home here',
  side: 'Side',
  sides: ['Dawn', 'Dusk'],
  difficulty: 'The others play as',
  fair: 'The same for both sides. Nobody ever gets more gold or health.',
  levels: {
    novice: {
      name: 'Novice',
      line: 'Learning the game: slow to react, one ability at a time, stays in the lane.',
    },
    adept: { name: 'Adept', line: 'Knows the champion, punishes big mistakes and helps in fights.' },
    veteran: { name: 'Veteran', line: 'Dodges, combines everything, roams and prepares for the giants.' },
    master: { name: 'Master', line: 'Quick and exact, counts your cooldowns and uses every opening.' },
  },
  talismans: 'Talismans',
  major: 'Great Oath',
  minor: 'Small Oaths',
  preset: 'Back to the suggestion',
  change: 'Change',
  needsBrand: 'Hunting in the wild is very slow without Hunter’s Brand.',
  controls: 'Controls',
  close: 'Close',
};
