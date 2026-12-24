# Items

Six slots plus one Lantern slot. Prices are totals. Numbers are starting values (see `GAME_DESIGN.md`).
The data in `src/content/items` wins. Selling gives back 70%, and a purchase can be undone until you leave the shop.
Each finished item answers a question the player is asking ("how do I survive burst?", "how do I kill tanks?").
Finished items of the same **family** (marked ◆) cannot be stacked.

## Starters (one per match)

| Item | Cost | Gives |
|---|---|---|
| Apprentice Blade | 450 | 8 Attack, 80 Health, 2.5% lifesteal |
| Cracked Prism | 400 | 15 Power, 70 Health, mana on last hit |
| Dented Shield | 450 | 110 Health, blocks part of champion attacks |
| Tracker's Knife | 400 | bonus damage and healing against monsters, grows with camps cleared |
| Wayfarer's Satchel | 400 | support income when allies near you last-hit, upgrades twice for free |
| Glowroot (consumable) | 50 | heals over 12 s, max 4 |

Also for sale at any time: **Snuffer** (consumable, 75). Around it enemy Lanterns go dark and become visible, and nobody can hide.

## Boots

*Worn Boots* (300, 0.4 speed) become one of five. All give 0.72 speed, Ghostmarch 0.98.

| Item | Cost | Gives |
|---|---|---|
| Drillmaster Boots | 1,050 | 22 Armor, attacks deal 10% less damage to you |
| Pilgrim Boots | 1,100 | 24 Resist, 25% Tenacity |
| Scribe's Slippers | 950 | 16 Haste |
| Fletcher's Boots | 1,050 | 33% attack speed |
| Ghostmarch Boots | 950 | highest speed, slows are 25% weaker |

## Components

| Item | Cost | Gives |
|---|---|---|
| Whetted Shard | 350 | 10 Attack |
| Heavy Maul Head | 1,200 | 35 Attack |
| Splitwood Limb | 350 | 13% attack speed |
| Keen Eyeglass | 550 | 14% crit |
| Barbed Tooth | 800 | 12 Attack, 5% lifesteal |
| Piercer's Awl | 700 | 8 Pierce, 10 Attack |
| Tallow Wand | 400 | 20 Power |
| Prism Core | 1,150 | 55 Power |
| Ink Phial | 350 | 260 Mana |
| Metronome | 350 | 7 Haste |
| Hide Wrap / Plated Vest | 300 / 800 | 15 / 38 Armor |
| Woven Charm / Veil Cloth | 400 / 850 | 20 / 40 Resist |
| Ox Heart / Giant's Rib | 450 / 1,000 | 170 / 380 Health |
| Healer's Thread | 400 | 5% stronger heals and shields, regeneration |
| Quick Buckle | 450 | 5% move speed |
| Rusted Pin | 800 | 80 Health, 7 Haste. Once every 6 s your damage cuts healing on the target by 40% for 3 s |

## Finished items

### Marksman and attacker
| Item | Cost | Stats | Unique effect |
|---|---|---|---|
| Sunsplitter | 3,300 | 60 Attack, 25% crit | Each critical hit opens a crack: later crits on that target deal 8% more, up to 5 cracks |
| Weathervane | 2,700 | 45% AS, 25% crit | Changing direction while attacking stores speed, up to 12% |
| Splinterstring | 2,750 | 30 Attack, 35% AS, 20% crit | Every third attack flies on through the target and hits what is behind it |
| Tallymark Bow | 3,000 | 25 Attack, 45% AS | Keeps count: every fifth attack on a target repeats a part of all damage counted so far |
| Red Thread | 3,200 | 50 Attack, 15% lifesteal | Overhealing is wound up and given back when you drop under 35% health |
| Wallbreaker Bolt ◆ | 3,000 | 40 Attack, 20% crit | 35% Pierce |
| Last Lamp ◆ | 2,900 | 45 Attack, 35 Resist | Dropping under 30% health lights a lamp: 3 s of extra lifesteal, and nearby stealth is revealed |
| Rust-Nail Arrow ✚ | 2,600 | 30 Attack, 20% AS, 20% crit | Attacks cut healing by 40% for 3 s |

### Fighter and assassin
| Item | Cost | Stats | Unique effect |
|---|---|---|---|
| Quarrel's End | 3,100 | 45 Attack, 300 Health, 15 Haste | Damaging a champion for 4 s in a row builds up to 10% more damage |
| Twin Verdict | 3,000 | 40 Attack, 20% AS, 200 Health | After an ability, the next attack hits twice at reduced damage |
| Butcher's Almanac | 2,900 | 40 Attack, 350 Health | Hits mark pages. At six, your next ability hit strips 25% Armor for 4 s |
| Second Wind Harness ◆ | 3,000 | 50 Attack, 15 Haste, 40 Armor | Losing 25% of your health within 2 s grants 25% speed and damage reduction for 2 s |
| Hollow Needle | 2,800 | 55 Attack, 18 Pierce | First hit from stealth or brush deals bonus damage and slows |
| Cutpurse Gloves | 2,700 | 50 Attack, 12 Pierce, 15 Haste | Takedowns refund 20% of the ultimate's cooldown |
| Quiet Knife | 2,900 | 50 Attack, 15 Pierce | Takedowns grant 1.5 s of stealth |
| Gravedigger's Spade ✚ | 2,700 | 40 Attack, 300 Health | Physical damage cuts healing by 40% for 3 s, by 60% on targets under half health |

### Mage
| Item | Cost | Stats | Unique effect |
|---|---|---|---|
| Crown of Noon | 3,400 | 110 Power | Power climbs by up to 30% the longer you go without being hit |
| Slowburn Censer | 3,000 | 75 Power, 250 Health | Area abilities leave embers on the ground for 3 s |
| Struck Tuning Fork | 2,900 | 85 Power, 500 Mana, 20 Haste | Three different abilities within 5 s: the third is 20% larger |
| Rimeglass | 2,700 | 70 Power, 350 Health | Enemies you hit while they are slowed dash 30% shorter for 3 s |
| Cleanlight Lens ◆ | 2,900 | 75 Power | 40% magic Pierce |
| Folding Screen | 3,000 | 85 Power, 45 Armor | Active: unfold for 1.5 s. You stand still, and projectiles from the front stop at the screen |
| Tidal Ledger | 2,700 | 65 Power, 700 Mana, 300 Health | Spending mana heals you for a part of it |
| Wormwood Vial ✚ | 2,600 | 70 Power, 250 Health, 10 Haste | Magic abilities cut healing by 40% for 3 s |

### Tank
| Item | Cost | Stats | Unique effect |
|---|---|---|---|
| Bramblecoat | 2,700 | 70 Armor, 300 Health | Every fifth hit you take bursts into thorns that damage and slow everybody around you |
| Kilnwork Plate | 3,000 | 600 Health, 10 Haste | Stores heat from hits you take. Your next control effect releases it as damage |
| Quietus Mantle | 2,900 | 60 Resist, 350 Health, 10 Haste | Once every 30 s, a control effect on you is halved and its caster is slowed |
| Iron Choir | 2,900 | 50 Armor, 50 Resist | More enemy champions nearby means more resistances |
| Millstone | 2,700 | 60 Armor, 300 Health, 15 Haste | Enemies near you are slowed right after they dash or blink |
| Oxblood Heart | 3,100 | 900 Health | 30% of all healing you receive also reaches the nearest ally |
| Thistle Collar ✚ | 2,500 | 55 Armor, 350 Health | Whoever attacks you takes damage, and their healing is cut by 40% for 3 s |

### Support
| Item | Cost | Stats | Unique effect |
|---|---|---|---|
| Shared Umbrella | 2,300 | 300 Health, 30 Armor, 30 Resist | Active: opens for 3 s. Allies underneath take 30% less area damage |
| Lullaby Chain | 2,300 | 35 Power, 15 Haste, mana regen, 8% stronger heals | Your heals and shields leave a note: the ally's next 3 attacks deal bonus magic damage and restore your mana |
| Pilgrim's Kettle | 2,200 | 300 Health, 15 Haste, 8% stronger heals | Active: puts down a kettle. Up to four allies can each drink once to heal |
| Tether Knot | 2,200 | 250 Health, 40 Armor, 15 Haste | Bind to an ally: when one of you is controlled, the other speeds up toward them |
| Marcher's Drum | 2,200 | 250 Health, 25 Resist, 15 Haste, 4% speed | Active: a 6 s beat. Allies walking the same way as you gain up to 25% speed |

Marksmen, fighters, mages and tanks each have one item that cuts healing (✚), all built from *Rusted Pin*, so nobody is forced
out of their class to answer a healer. Several of them on one target do not add up: the strongest counts.
