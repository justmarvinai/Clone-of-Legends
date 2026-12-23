/** Every text the player can read. */
export const text = {
  title: 'Sunderlight',
  tagline: 'The day broke in two. Hold your half.',
  enter: 'Enter the training yard',
  milestone:
    'Milestone 1: Feel. Figures and surroundings are plain on purpose, final art starts with the next milestone.',
  desktopOnly: 'Sunderlight needs a mouse and a keyboard. Please open it on a computer.',
  noWebgl:
    'Your browser could not start 3D graphics (WebGL 2). Please turn on hardware acceleration or try another browser.',
  loading: 'Raking the yard',
  paused: 'Paused',
  resume: 'Back to the yard',
  leave: 'Leave the yard',
  fullscreen: 'Full screen',
  fallen: 'You fell. Back in a moment.',
  reject: {
    cooldown: 'Not ready yet',
    mana: 'Not enough mana',
    locked: 'Not learned yet',
    controlled: 'You cannot act',
    grounded: 'You cannot move away',
  },
  training: {
    title: 'Training yard',
    level: 'Level',
    noCooldowns: 'No cooldowns',
    freeMana: 'Free mana',
    reset: 'Reset the figures',
    dps: 'Damage per second',
    lastHit: 'Last hit',
    attacks: 'Attacks per second',
    range: 'Attack range',
  },
  settings: {
    title: 'Settings',
    castMode: 'Casting',
    quick: 'On key press',
    release: 'Aim while held',
    confirm: 'Aim, then click',
    camera: 'Camera follows you',
    volume: 'Volume',
    shake: 'Camera shake',
    overlay: 'Performance numbers',
  },
  keys: {
    title: 'Controls',
    rows: [
      ['Right click', 'Move, or attack an enemy'],
      ['Q W E R', 'Abilities toward the cursor'],
      ['D', 'Blink'],
      ['A + left click', 'Attack-move'],
      ['X', 'Attack-move at the cursor, at once'],
      ['S / H', 'Stop / hold position'],
      ['Y', 'Camera: follow or free'],
      ['Space', 'Look at yourself'],
      ['Wheel', 'Zoom'],
      ['Esc', 'Pause and settings'],
    ],
  },
  perf: {
    title: 'Performance',
    copy: 'Copy report',
    copied: 'Copied',
    fps: 'Frames per second',
    low: 'Slowest 1%',
    frame: 'Work per frame',
    tick: 'Simulation tick (99%)',
    input: 'Input delay',
    draw: 'Draw calls',
  },
  passives: {
    'juno.vigil': {
      name: 'Vigil',
      body: 'Standing still for {fullAfter} s extends your attack range by up to {range}. Walking ends it.',
    },
    'brannoch.toll': {
      name: 'Toll',
      body: 'Every third ability that hits somebody rings your bell. It deals {damage} + {perLevel} per level + {healthShare} of your health to everyone around you.',
    },
  } as Record<string, { name: string; body: string }>,
  abilities: {
    'juno.ricochet': {
      name: 'Ricochet',
      body: 'A shot that deals {damage} + {attackShare} of your Attack. It jumps to an enemy behind the first for {jumpShare}, or for {jumpShareOnKill} if the first one falls.',
    },
    'juno.censer': {
      name: 'Censer',
      body: 'Smoke for {duration} s. Nobody can look into it from outside.',
    },
    'juno.recoil': {
      name: 'Recoil',
      body: 'A short blast deals {damage} + {attackShare} of your Attack, slows by {slow} and throws you backward. Your next attack is ready at once.',
    },
    'juno.canonize': {
      name: 'Canonize',
      body: 'Take aim for a second, then fire across the yard for {damage} + {attackShare} of your Attack. Grows by {growth} with every unit it passes through.',
    },
    'brannoch.gate': {
      name: 'Barred Way',
      body: 'Plant a gate for {duration} s that deals {damage} + {healthShare} of your health. Friends walk through it, enemies cannot.',
    },
    'brannoch.brace': {
      name: 'Stand Firm',
      body: 'Brace behind your door for {duration} s: {share} less damage from the front, but you walk slower and cannot attack. Press again to throw it back: {damage} plus everything the door took.',
    },
    'brannoch.charge': {
      name: 'Shoulder Through',
      body: 'Charge forward and shove enemies aside for {damage} + {attackShare} of your Attack. Whoever hits a wall or a gate is stunned for {stun} s.',
    },
    'brannoch.vice': {
      name: 'Closing Time',
      body: 'Two tall gates slide together and carry everyone between them to the middle: {damage} + {healthShare} of your health and a stun of {stun} s.',
    },
    'talisman.blink': {
      name: 'Blink',
      body: 'Step up to {range} units through anything.',
    },
  } as Record<string, { name: string; body: string }>,
  cooldown: 'Cooldown',
  mana: 'Mana',
  seconds: 's',
};
