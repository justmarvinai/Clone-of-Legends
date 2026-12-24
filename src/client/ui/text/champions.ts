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
  ysolde: {
    name: 'Ysolde',
    role: 'Duelist',
    line: 'Writes down every blow she takes and collects with interest.',
  },
  kessrith: {
    name: 'Kessrith',
    role: 'Assassin',
    line: 'Smells the wounded, puts out its lamp and comes out of the dark.',
  },
  vespera: {
    name: 'Vespera',
    role: 'Mage',
    line: 'Writes a sentence of ink and lets it strike a second time.',
  },
  oona: {
    name: 'Oona',
    role: 'Enchanter',
    line: 'Puts up lamps that heal, guide and carry her sparks.',
  },
};

export const passives: Record<string, Entry> = {
  'juno.vigil': {
    name: 'Vigil',
    body: 'Standing still for {fullAfter} s extends your attack range by up to {range}. Walking ends it.',
  },
  'ysolde.ledger': {
    name: 'Ledger',
    body: '{share%} of the damage that champions deal to you becomes their debt. Every hit of yours collects a third of it as extra damage. Debts lapse after {lasts} s.',
  },
  'kessrith.guttering': {
    name: 'Guttering',
    body: 'Champions below {below%} health glow for you from {radius} units away, even through fog. You run {speed%} faster toward them.',
  },
  'vespera.annotated': {
    name: 'Annotated',
    body: 'Your abilities write on enemies. The third mark goes off for {damage} + {perLevel} per level + {power%} of your Power.',
  },
  'oona.warm_glow': {
    name: 'Warm Glow',
    body: 'Friends near your lamps recover {heal} + {perLevel} per level + {power%} of your Power every second.',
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
  'ysolde.itemize': {
    name: 'Itemize',
    body: 'Thrust forward for {damage} + {attackShare%} of your Attack. Up to {thrusts} times in a row. A thrust into a new direction deals {newWay%}.',
  },
  'ysolde.escrow': {
    name: 'Escrow',
    body: 'For {duration} s, {share%} of the damage you take is postponed and paid over {over} s. A takedown cancels what is left.',
  },
  'ysolde.interest': {
    name: 'Interest',
    body: 'Your next two attacks are {attackSpeed%} faster and deal {damage} more. The second slows by {slow%}, and by up to {debtSlow%} more the higher the debt.',
  },
  'ysolde.foreclosure': {
    name: 'Foreclosure',
    body: 'Mark a champion for {duration} s and deal {damage} + {attackShare%} of your Attack. Their debt counts double and does not lapse, and nothing slows you while you chase them.',
  },
  'kessrith.lunge': {
    name: 'Lunge',
    body: 'Leap at a target and bite for {damage} + {attackShare%} of your Attack. If it glows, {refund%} of the cooldown comes back.',
  },
  'kessrith.snuff': {
    name: 'Snuff',
    body: 'Put out your lamp: {stealth} s of stealth, twice as long if no enemy sees you, and {speed%} more speed. Your next bite deals {damage} + {attackShare%} of your Attack more and silences for {silence} s.',
  },
  'kessrith.worry': {
    name: 'Worry',
    body: 'Take hold of the enemy in front of you for {hold} s and drag them backward. Bites {bites} times for {damage} + {attackShare%} of your Attack.',
  },
  'kessrith.lights_out': {
    name: 'Lights Out',
    body: 'Darkness for {duration} s. Enemies inside see only what is close, and all of them glow for you. Your attacks there deal {damage} + {attackShare%} of your Attack more.',
  },
  'vespera.stroke': {
    name: 'Stroke',
    body: 'A line of ink deals {damage} + {power%} of your Power, and {later%} of that to everybody after the first.',
  },
  'vespera.full_stop': {
    name: 'Full Stop',
    body: 'A dot that lands after {delay} s for {damage} + {power%} of your Power. It slows by {slow%}, and stuns for {stun} s in its middle.',
  },
  'vespera.strikethrough': {
    name: 'Strikethrough',
    body: 'Dash along a line and deal {damage} + {power%} of your Power to everything you cross out.',
  },
  'vespera.final_draft': {
    name: 'Final Draft',
    body: 'Your last three words strike once more, all at once, with {strength%} of their damage.',
  },
  'oona.flicker': {
    name: 'Flicker',
    body: 'A spark deals {damage} + {power%} of your Power and slows by {slow%}. When it meets a lamp it jumps on from lamp to lamp and grows by {growth%} each time.',
  },
  'oona.light_the_way': {
    name: 'Light the Way',
    body: 'Put up a lamp for {duration} s, up to {limit} of them. Lamps closer than {link} units are joined by a line on which friends run {speed%} faster. Enemies can break lamps.',
  },
  'oona.cup_the_flame': {
    name: 'Cup the Flame',
    body: 'Shield yourself or a friend from {shield} + {power%} of your Power for {duration} s. {lampBonus%} stronger near a lamp.',
  },
  'oona.festival_night': {
    name: 'Festival Night',
    body: 'You and all lamps flare up. Friends nearby recover {heal} + {healPower%} of your Power. Enemies take {damage} + {power%} of your Power, and those who look into the light are blinded for {blind} s.',
  },
};
