# Game Design

The game is called **Sunderlight**.

All numbers are starting values. They live in `src/content/` once code exists and get tuned with
headless bot matches. If this file and the content data disagree, the data wins and this file gets fixed.

## 1. What we are making

A single-player 5v5 lane MOBA in the browser: you plus 4 bot allies against 5 bot enemies.

It is an **original game in the genre League of Legends defined for most players**. We match the genre's
depth and pace: last-hitting, lane trading, skillshots, jungling, item builds, teamfights, sieges.
We do not copy League's (or anyone's) characters, kits, item list, map layout, art, UI, text, sound or lore.
Rule of thumb: rules of the genre are fine, somebody's expression of them is not.

### Pillars

1. **Instant.** Input to visible reaction in under 50 ms on average. Every click, cast and hit answers back.
2. **Readable.** At any moment in a 5v5 you can tell who is casting what, and where it will land.
3. **Fair opponents.** Bots use the same commands, vision, gold and cooldowns as you. They win by playing well.
4. **A map that changes.** Daylight itself is territory. A glance at the ground tells you who is winning.
5. **Always a next decision.** No dead minutes: something contestable is up, or about to be.

## 2. World

The day broke. The sun stopped on the horizon and the world split into a side of permanent dawn and a side
of permanent dusk. Between them runs **the Seam**. Two powers fight along it:

- **The Aurean Host** (Dawn, west): brass, sailcloth, wheat gold, warm white stone.
- **The Vesper Court** (Dusk, east): slate, silver, violet glass, cool lamplight.

Champions are individuals with their own motives, and fight for either side.

## 3. Match flow (standard mode)

| Time | What happens |
|---|---|
| 0:00 | Spawn, shop open, 500 gold |
| 0:30 | First wave leaves the base, then one every 28 s |
| 1:00 | Jungle camps appear |
| 4:30 | First **Colossus** walks the Seam |
| 8:00 | **Siegeback** camp appears |
| 18:00 | First **Eclipse** can be fought |
| 24:00 | Every wave carries a Ram, two from 30:00 on |
| 18:00 | Walls begin to **crumble**: structures take 34% more damage with every further minute |
| 26:00 | Beacons no longer relight, so the way into a base stays open |
| 22–32 | Target length of an even match. Adept bots need 27 minutes on average, two teams of Veterans 33 |

Phases to design for: **laning** (0–10), **roaming and objectives** (10–18), **sieges and teamfights** (18+).

## 4. Map: the Broken Meridian

260 × 170 units (1 unit ≈ 1 m). Champion radius is about 0.75, base move speed about 5.5 units/s.

Bases sit **west and east**, not on a diagonal. Widescreen monitors then show the most useful direction,
and neither team has enemies hidden under the HUD. The map has 180° rotational symmetry, so both
teams get identical distances and angles.

```
            High Road (ridge, windmills)
      ┌───────────●────●──┐ ┌──●────●───────────┐
      │   north wing      │N│     north wing    │
 ┌────┴──┐   ▲ ▲ ▲     ┌──┴─┴──┐    ▲ ▲ ▲    ┌──┴────┐
 │ DAWN  ●──●─────●────┤Sundial├────●─────●──● DUSK  │
 │Daywell│   ▲ ▲ ▲     └──┬─┬──┘    ▲ ▲ ▲    │Daywell│
 └────┬──┘                │S│                └──┬────┘
      │   south wing      │ │     south wing    │
      └───────────●────●──┘ └──●────●───────────┘
            Low Road (flooded terraces)
   ● tower   ▲ camp   N / S = the two Hollows in the Seam
```

The lanes have the same names for both sides: High Road is always the northern one.

- **High Road**: ridge lane. Long sight lines, narrow brush.
- **Ledges**: both outer lanes have one drop per side into the jungle below. A click past the edge jumps down, nobody walks back up. Boards with arrows mark the spot, small arrows show it on the minimap.
- **Sundial Way** (mid): shortest lane, through a wide plaza around a shattered sundial. Two curved rim walls
  shield opposite quarters of the plaza, so each side has one safe flank and one exposed flank.
- **Low Road**: terraces with ankle-deep water, denser brush, built for 2v2.
- **The Seam**: a dry, winding riverbed running north–south across all three lanes. It holds two **Hollows**.
- **Jungle**: four wings, linked by paths and thin walls that dashes can cross.
- **Watchposts**: two in the Seam. Stand on one uncontested for 3 s to see that stretch of Seam for 90 s.

### Daylight as territory

A visible boundary between dawn light and dusk light crosses the map, starting on the Seam.
When a tower falls, the boundary bends toward the loser in that lane. While in **your own light** and
out of combat for 4 s you gain 8% move speed and light health regeneration. Terrain, grading,
shadows, ambient sound and lamps all follow the boundary. It is never a combat stat, so it
rewards winning without deciding fights.

Towers carry the light: around every standing structure and lamp the ground keeps the colour of its side.
When the Daywell falls or a side gives up, its light goes out for good.

### Structures (per team)

- 3 towers per lane: **Outer**, **Inner**, **Gate**. A tower is protected until the one in front of it falls.
- 1 **Beacon** behind each Gate. When destroyed, enemy waves in that lane include a **Zealot** until it relights (4:30).
  Beacons that fall after 26:00 stay dark.
- 2 **Core towers** and the **Daywell** (8,000 health). Destroy the enemy Daywell to win.
- Towers **crack** at 66% and 33% health. Each crack pays gold to nearby attackers, so early pressure is rewarded.
- Targeting: closest minion first. Hitting an enemy champion under their tower pulls its fire onto you. Consecutive
  shots on one champion ramp up. Towers take far less damage when no enemy minions are near, and none from abilities.
- Structures are solid. Paths lead around them, and nobody hides or gets stuck behind one.

A wave spreads its blows over several enemies and does not strike in step, so minions lose health in small steps
and a last hit is a matter of timing, not of luck. Minions step aside for champions of their own side. Enemy minions stand in the way, so a wave is also a wall.

## 5. Units

**Waves**: 3 Shieldhands (melee), 3 Slingers (ranged), plus a Ram (siege) every third wave, every second from 15:00, every wave from 24:00.
Zealots replace the Ram in a lane with a dark Beacon.

**Camps** (each side has six, respawn 1:45, buff camps 4:00):

| Camp | Shape of the fight | Reward |
|---|---|---|
| Thornmane | one big melee beast | **Wildfire**: first damaging ability on each champion deals bonus burn (8 s per target) |
| Stillhorn | one big slow caster | **Wellspring**: resource regeneration, and takedowns restore a chunk of it |
| Shardlings | five tiny, splits when killed | gold-heavy, rewards area damage |
| Lamp Moths | three ranged, scatter | XP-heavy |
| Mosshorn | tanky, knocks back | health restore |
| Rimecrawlers | two, one shields the other | even split |

**Siegeback** (neutral, 8:00, respawns 6:00): beat it and it changes sides, walks down the nearest lane
and rams the next tower. The other team can kill it on the way.

### Colossus (4:30, then every 5:00)

A walking stone giant that **patrols the Seam** from one Hollow to the other, so the fight's location changes
minute by minute. The winning team **chooses one of two Sigils**, permanent and stacking up to 4. The player
chooses for their team (8 s timer, sensible default) and enemy bots choose by team composition.

Sigils: *Flint* (damage), *Bark* (Armor and Resist), *Gale* (out-of-combat speed, slow resist),
*Brook* (regeneration), *Bell* (Haste), *Lens* (damage to structures and vision range).
Taking the same Sigil twice **evolves** it into a stronger form with a new effect, so teams choose between breadth and depth.

### Eclipse (18:00, then every 6:00)

A vast winged thing lands in one of the two Hollows, announced 60 s ahead. Slaying it starts an **Eclipse**
for 2:30: the whole map tilts to your light, your nearby minions hit harder and take less damage,
and your champions recall faster. It exists to end stalemates.

## 6. Champions: shared rules

- Abilities: passive, **Q W E**, ultimate **R**. Two **Talismans** on **D F**.
- **16 levels**: Q/W/E have 4 ranks each, R has 3 (levels 6, 10, 14). Level 16 unlocks **Apex**, a champion-specific
  upgrade to the passive.
- Every kit has one idea nobody else has, at least one skill to aim, and a clear weakness. See `docs/CHAMPIONS.md`.

### Stats

Health, Mana (or a champion resource), **Attack**, **Power**, **Armor**, **Resist**, attack speed, critical chance, **Haste**,
**Pierce**, lifesteal, range, move speed, regeneration, Tenacity.

```
damage taken  = raw × 100 / (100 + effective resistance)
effective res = max(0, resistance × (1 − %pierce) − flat pierce)
cooldown      = base × 100 / (100 + Haste)
critical hit  = 175% of Attack, using bad-luck protection instead of pure randomness
stat at level = base + growth × (level − 1)
```

Damage types: physical (Armor), magic (Resist), true. Control: slow, root, silence, stun, airborne, fear, ground (no dashes).
Tenacity shortens everything but airborne.

### Feel rules (these are requirements)

- Attacks have **wind-up → impact → recovery**. Moving during recovery cancels only the recovery, so kiting is a skill.
- Moving during wind-up cancels the attack. Commands given during a cast are **buffered**, never dropped.
- Turning is fast (≤ 80 ms for 180°) and never delays a cast.
- Dashes, blinks and Talismans react on the next simulation tick.
- Quick cast by default, with range indicators on hold. Normal cast and per-ability settings are available.
- Nobody gets stuck behind others: whoever cannot move for 0.6 s squeezes past for a moment.
- Attack-move, attack-move-click, stop, hold, attack champions only (while `C` is held), camera lock, show off (`V`).
- Hits produce feedback on several channels: flash, damage number, sound, small stagger, health bar notch.
  Screen shake only for ultimates and structures, with a slider.

## 7. Economy and pacing

| Source | Gold |
|---|---|
| Passive | 2 per s from 1:00 |
| Shieldhand / Slinger / Ram | 20 / 16 / 55, growing slowly |
| Takedown | 300 base, 150–900 with streak bounties, plus an assist pool |
| Tower crack / tower | 120 local / 250 local + 100 team |
| Camp | 60–110 |

- Last hits give gold. Nearby minion deaths give XP, shared between allies in range.
- Expected gold at 10:00: about 3,500 for a good laner. First finished item at 8–10 min, full build at 27+.
- Death timer: 6 s + 2.2 s per level, plus up to 50% after 20:00, capped at 58 s.
- Comeback levers: streak bounties, objective bounties for a team far behind, XP catch-up. No hidden rubber-banding.
- Recall: 7 s channel, interrupted by damage.
- **Hearthwind**: whoever sets out from home runs 50% faster for up to 10 s. The first blow ends it, given or taken.

## 8. Talismans and Oaths (chosen before the match)

**Talismans**, pick two: *Blink* (short teleport) · *Cinder Trail* (you leave a burning path for 3 s) ·
*Shared Breath* (one heal, split between you and the weakest ally nearby) · *Stoneskin* (shield that slows you slightly) ·
*Slipstream* (a lane of wind that speeds up every ally in it) · *Unbind* (remove control) ·
*Waygate* (a door to an allied tower that stays open 5 s for the whole team) ·
*Hunter's Brand* (heavy damage to monsters, required for junglers).

**Oaths**: 1 major and 2 minor. Six majors at launch, one per playstyle:

- *Oath of the Long Blade*: after 3 hits in a row on a champion, the next 3 s of attacks are faster.
- *Oath of the Struck Match*: hitting with two different abilities ignites a burst.
- *Oath of the Last Wall*: controlling an enemy hardens you, then releases a shockwave.
- *Oath of the Open Hand*: your next heal or shield also speeds up both of you.
- *Oath of the Red Harvest*: takedowns shorten your basic cooldowns and grant speed.
- *Oath of the Patient Eye*: damage from long range marks the target, and allies' next hit deals bonus damage.

Twelve minors:

| | |
|---|---|
| Hearthbread | faster recovery when nobody has hurt you for 6 s |
| Second Helping | takedowns give back 12% of missing health and mana |
| Coin Purse | every fifth last hit pays 12 more gold |
| Stonebreaker | 12% more damage to structures |
| Night Watch | Lanterns burn longer and see further, breaking one pays 15 more gold |
| Unbowed | 12% Tenacity, 10% more under 40% health |
| Slow Bloom | 12 Haste from level 8 on |
| Deep Well | ability hits on champions add 20 mana, up to 300 |
| Fleet Foot | 3% move speed, 2% more in your own light |
| Thick Skin | attacks of champions deal a little less damage |
| Last Word | 7% more damage to champions under 35% health |
| Tinker | Talismans are ready 15% sooner |

Every champion has a recommended preset per role. The choice is remembered per champion and role.

## 9. Vision

- Fog of war with real lines of sight: rock, closed gates and brush hide what is behind them. From inside a brush you see out.
- **Lanterns** (wards): 2 charges, a new one every 90 s, burn for 100 s, invisible after 1 s, three per champion. Breaking one pays 25 gold.
  They stand in nobody's way, and neither do Oona's lamps.
- **Snuffer** (consumable): reveals and disables Lanterns in an area until destroyed.
- Hidden states: *stealth* (revealed by towers and Snuffers) and *brush* (revealed by entering).
- Bots see only what their team sees.

## 10. Modes and meta at release

- **Standard match** 5v5 with role choice and bot difficulty.
- **Training ground**: free gold, levels, cooldown resets, dummies, spawnable bots.
- **Guided first match**: teaches moving, last-hitting, abilities, shopping, towers, objectives.
- Champion select with roles, Talismans, Oaths and item preset. No bans, no duplicate champions.
- In match: shop with recommendations and search, scoreboard, pings that allied bots obey, minimap, kill feed, pause.
- After: scoreboard, damage and gold graphs, match history, champion mastery (cosmetic only).

Out of scope for release 1: other maps and modes, online multiplayer, accounts, purchases.
