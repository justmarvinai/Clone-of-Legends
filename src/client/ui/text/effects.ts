interface Entry {
  name: string;
  body: string;
}

/** Badges above the ability bar, by id of the effect. */
export const effects: Record<string, Entry> = {
  'buff.wildfire': {
    name: 'Wildfire',
    body: 'Your first damage on a champion sets it on fire: {damage} and {perLevel} per level over {duration} s, and a short slow. Once every {every} s for each champion.',
  },
  'buff.wellspring': {
    name: 'Wellspring',
    body: 'More Haste, and mana flows back. Takedowns give back {restore%} of your mana at once.',
  },
  'buff.moss': { name: 'Moss', body: 'Heals {share%} of your health over {duration} s.' },
  'buff.hearthwind': {
    name: 'Hearthwind',
    body: 'You run {speed%} faster on your way from home. The first blow ends it, given or taken.',
  },
  'buff.eclipse': {
    name: 'Eclipse',
    body: 'The whole map stands in your light. Minions near you hit harder and last longer, and the way home is short.',
  },
  'buff.glowroot': { name: 'Glowroot', body: 'Heals {perSecond} per second.' },
  'buff.second_wind': { name: 'Second Wind', body: 'You take {taken!} less damage.' },
  'buff.umbrella': { name: 'Under the Umbrella', body: 'Area attacks deal {taken!} less damage to you.' },
  'buff.lullaby': { name: 'Lullaby', body: 'Your next attacks deal extra magic damage.' },
  'buff.tether': {
    name: 'Tether Knot',
    body: 'When your friend is stopped by an enemy, you run {speed%} faster.',
  },
  'buff.drum': { name: 'Marching Beat', body: 'Friends who walk your way are up to {speed%} faster.' },
  'debuff.burning': { name: 'Burning', body: 'You lose health every moment.' },
  'debuff.watched': { name: 'Watched', body: 'The next hit of another enemy deals extra damage.' },
  'debuff.page': { name: 'Marked Page', body: 'At six pages an ability strips your Armor.' },
  'debuff.stripped': { name: 'Stripped', body: 'You have {armor%} less Armor.' },
  'debuff.crack': { name: 'Cracks', body: 'Critical hits of the one who opened them hurt you more.' },
  'debuff.tally': { name: 'Tally', body: 'The fifth attack repeats a part of the damage.' },
  'ysolde.escrow': { name: 'Deferral', body: 'Half of the damage you take is put off until later.' },
  'ysolde.instalments': { name: 'Instalments', body: 'You pay for the damage you put off, bit by bit.' },
  'ysolde.interest': {
    name: 'Interest',
    body: 'Your next two attacks strike quickly. The second one slows.',
  },
  'ysolde.foreclosure': { name: 'Foreclosure', body: 'Ysolde hunts you, and nothing slows her down.' },
  'ysolde.pursuit': { name: 'Pursuit', body: 'Nothing slows you on the way to the one you marked.' },
  'kessrith.ambush': { name: 'Lamp Out', body: 'Your next attack silences.' },
  'kessrith.night_teeth': { name: 'Night Teeth', body: 'Your attacks deal extra damage in the dark.' },
  'kessrith.lost': { name: 'Lost in the Dark', body: 'You see much less far.' },
  'vespera.ink': {
    name: 'Ink',
    body: 'Vespera has written on you. Three marks make her next ability worse.',
  },
  'oona.guided': { name: 'Guided', body: 'You run faster along the light between two lamps.' },
  'oona.dazzled': { name: 'Dazzled', body: 'You looked into the light and see much less far.' },
  'nim.double': {
    name: 'Double or Nothing',
    body: 'Your coin shows both sides. Abilities recover faster, and you take more damage.',
  },
  'okko.loaded': { name: 'Hot Rivets', body: 'Your next attacks deal extra damage and soften Armor.' },
  'okko.softened': { name: 'Softened', body: 'Hot rivets have softened your Armor.' },
  'okko.launching': { name: 'Launch Day', body: 'You fire while you walk, through everybody.' },
  'bastian.fold': { name: 'Gathered', body: 'Each sheep around you catches one shot of an enemy champion.' },
  'sigil.flint': {
    name: 'Sigil of Flint',
    body: 'More Attack and Power for the whole team.',
  },
  'sigil.bark': { name: 'Sigil of Bark', body: 'More Armor and Resist for the whole team.' },
  'sigil.gale': { name: 'Sigil of Gale', body: 'More move speed, and slows bite less.' },
  'sigil.brook': { name: 'Sigil of the Brook', body: 'Missing health and mana flow back every {every} s.' },
  'sigil.bell': { name: 'Sigil of the Bell', body: 'More Haste for the whole team.' },
  'sigil.lens': {
    name: 'Sigil of the Lens',
    body: 'You see further and deal {structures%} more damage to towers.',
  },
};

/** What a Sigil does on top when it is won for the second time. */
export const evolved: Record<string, string> = {
  flint: 'Twice: champions under {below%} health take {execute%} more damage.',
  bark: 'Twice: {calm} s without a fight grow a shield of {shield%} of your health.',
  gale: 'Twice: takedowns make you {speed%} faster for {seconds} s.',
  brook: 'Twice: {evolved%} of your damage to champions heals you.',
  bell: 'Twice: your ultimate and your Talismans bring your other abilities back sooner.',
  lens: 'Twice: once every {every} s a hit burns {burn%} of a champion’s health.',
};

/** What stops the player right now. */
export const states = {
  stunned: 'Stunned',
  airborne: 'In the air',
  rooted: 'Rooted',
  silenced: 'Silenced',
  slowed: 'Slowed',
  hidden: 'Hidden',
  brush: 'In the brush',
};
