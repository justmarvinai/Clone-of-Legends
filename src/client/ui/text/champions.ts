interface Entry {
  name: string;
  body: string;
}

export const champions: Record<string, { name: string; role: string; line: string }> = {
  juno: {
    name: 'Juno',
    role: 'Marksman',
    line: 'Stands still, aims far, and hides in the smoke of her censer.',
  },
  brannoch: {
    name: 'Brannoch',
    role: 'Guardian',
    line: 'Closes the way with gates and pushes enemies against them.',
  },
};

export const passives: Record<string, Entry> = {
  'juno.vigil': {
    name: 'Vigil',
    body: 'Standing still for {fullAfter} s extends your attack range by up to {range}. Walking ends it.',
  },
  'brannoch.toll': {
    name: 'Toll',
    body: 'Every third ability that hits somebody rings your bell. It deals {damage} + {perLevel} per level + {healthShare%} of your health to everyone around you.',
  },
};

export const abilities: Record<string, Entry> = {
  'juno.ricochet': {
    name: 'Ricochet',
    body: 'A shot that deals {damage} + {attackShare%} of your Attack. It jumps to an enemy behind the first for {jumpShare%}, or for {jumpShareOnKill%} if the first one falls.',
  },
  'juno.censer': {
    name: 'Censer',
    body: 'Smoke for {duration} s. Nobody can look into it from outside.',
  },
  'juno.recoil': {
    name: 'Recoil',
    body: 'A short blast deals {damage} + {attackShare%} of your Attack, slows by {slow%} and throws you backward. Your next attack is ready at once.',
  },
  'juno.canonize': {
    name: 'Canonize',
    body: 'Take aim for a second, then fire across the land for {damage} + {attackShare%} of your Attack. Grows by {growth%} with every unit it passes through.',
  },
  'brannoch.gate': {
    name: 'Barred Way',
    body: 'Plant a gate for {duration} s that deals {damage} + {healthShare%} of your health. Friends walk through it, enemies cannot.',
  },
  'brannoch.brace': {
    name: 'Stand Firm',
    body: 'Brace behind your door for {duration} s: {share%} less damage from the front, but you walk slower and cannot attack. Press again to throw it back: {damage} plus everything the door took.',
  },
  'brannoch.charge': {
    name: 'Shoulder Through',
    body: 'Charge forward and shove enemies aside for {damage} + {attackShare%} of your Attack. Whoever hits a wall or a gate is stunned for {stun} s.',
  },
  'brannoch.vice': {
    name: 'Closing Time',
    body: 'Two tall gates slide together and carry everyone between them to the middle: {damage} + {healthShare%} of your health and a stun of {stun} s.',
  },
};
