# Changelog

Format: [Keep a Changelog](https://keepachangelog.com). Versions: `0.<milestone>.<patch>` until 1.0.

## [0.5.0] - 2026-12-24

Ten champions, so that in every match ten different ones meet.

### Added

- **Four champions** with models, animations, effects, sounds, portraits and pictures of their own:
  - **Dunmarrow**, warden of the Wild, buries what falls around him and calls the dead out of their barrows.
  - **Nim**, trickster, plays heads or tails with a coin everybody can see, and leaves doubles behind.
  - **Okko**, marksman, fires faster and faster, as long as nobody makes him stop.
  - **Bastian**, guardian, leads a flock of stone sheep that catch shots and charge.
- Bots play all four and know how to play against them: they trample barrows, shoot past plates instead of into them, stay out of the ring of tombs, and fall for Nim's doubles less often the better they are.

### Changed

- All ten champions were balanced against each other. Juno's shots and Brannoch's charge hurt a little less. Ysolde writes down and collects more, her debts last 8 s, Foreclosure lasts 10 s, and she lives longer. Kessrith and Vespera got a little stronger.
- Bots finish matches better: with the enemy base open and its defenders far away nobody turns around any more, and an open Daywell is defended as long as an enemy stands in front of it.
- Masters leave a lost duel in the lane in time, compare the way to the enemy base with the respawn times before they try to end a match, and then walk past every wave.
- Walls crumble faster from 18:00 on, 34% more damage per minute instead of 20%, so matches stay as short as before although bases are defended better.
- Nobody appears twice in a match any more. Bots take the seats they are good at.
- A match loads only the champions that take part, and all models arrive packed: 16 MB instead of 21 MB until the first step.

### Fixed

- **Champions could get stuck for good between a jungle camp and a wall**, or circle a monster that stood right on a corner of their way. That could happen to the player as well. Whoever gets nowhere for a moment now squeezes past.
- Bots swayed back and forth where two of their plans met: at the door of an open base, in front of a gate they defend, and at the edge of a fight they had just left. They also give up a giant that stronger enemies already hold.
- Bots stood still like statues when their waiting place was next to a rock or a friend.
- The slow of Ysolde's Interest hardly grew with the debt, because her own blows had already collected most of it.
- The performance test showed no gates, and bots gave up on giants behind a wall.
- Status badges of champion abilities showed technical names instead of a text.
- No match could be started on the live site: a helper for shadows needed WebAssembly, which the security rules of the site forbid. The browser tests now run with the same rules.
- "Some files could not be loaded" also appeared when the page had been open during an update, because the files of the old version were gone. The page now loads itself again and starts the chosen match. Short hiccups of the connection are bridged, and if loading fails for good there are buttons to try again or go back to the lobby.

## [0.4.0] - 2026-12-24

Opponents that think, and four new champions, so that every role has its specialist.

### Added

- **Four champions** with models, animations, effects, sounds, portraits and pictures of their own:
  - **Ysolde**, duelist on the High Road, writes down every blow she takes and collects with interest.
  - **Kessrith**, hound of the Wild, smells the wounded, puts out its lamp and strikes from the dark.
  - **Vespera**, mage, writes a sentence of ink and lets it strike a second time.
  - **Oona**, enchanter, puts up lamps that heal, guide friends and carry her sparks.
- **New bots.** They remember whom they saw and where, estimate how a fight would end, trade in the lane, keep their distance, step out of shots, combine abilities, roam, set ambushes, put up Lanterns, prepare for giants, besiege, come home when the base is in danger, and end the match when they can.
- **Four difficulties** in the lobby: Novice, Adept, Veteran and Master. They differ in skill only. Nobody gets more gold or health.
- Allies follow pings and answer them, help the player in fights, and leave last hits, camps and nearly fallen enemies to the player.
- Bots buy against what they face, and every bot has a temperament, so matches differ.
- `pnpm league` and `pnpm brawl` measure how good the levels and champions are. `?match&minds` shows what the bots think.

### Changed

- The lobby shows six champions and fits into smaller windows. The start button is always in view.
- Waves spread their blows over several enemies and no longer strike in step. Minions lose health in small steps, so last hits can be timed.
- **Hearthwind**: whoever sets out from home runs 50% faster for up to 10 s, until the first blow.
- The Daywell has more health, so nobody loses a match within five seconds. Walls crumble from 18:00 on instead of 26:00, Beacons that fall after 26:00 stay dark, and late death timers are a little longer, so a won fight decides more.
- Large fights draw up to a fifth fewer triangles and look the same: shadows use simpler shapes, plants waste nothing.

### Fixed

- Bots learned their third ability only around level 10.
- Champions could get stuck between a Gate tower and the wall.
- Lamps and Lanterns no longer stand in anybody's way. Two who block each other in a narrow place now squeeze past each other.

## [0.3.0] - 2026-12-23

The first whole match: from the first wave to the fall of the Daywell, five against five.

### Added

- The Broken Meridian, 260 by 170 units: three lanes, four wings of jungle, the Seam with its two Hollows, two bases, brush, watchposts, and four ledges where boards with arrows show that champions can jump down.
- Waves with Rams and Zealots, nine lane towers per side that crack and fall, Beacons, Core towers and the Daywell. Every fallen tower moves the border between day and night.
- Gold, experience, 16 levels, death timers, recall, bounties, help for a side that is far behind.
- Six kinds of jungle camps with buffs. Three giants: Siegeback changes sides when beaten, the Colossus walks the Seam and leaves one of six Sigils, the Eclipse turns the whole map to your light.
- The market with all 68 items, search, suggestions per champion and role, taking a purchase back, selling. Four of them cut healing.
- Eight Talismans, six large and twelve small Oaths, chosen in the lobby and remembered per champion and role.
- Fog with real lines of sight, brush, Lanterns, Snuffers, stealth.
- Interface: lobby, champion panel, market, minimap, scoreboard, news, ping wheel, death view, end screen. Its size and the side of the minimap can be set.
- Simple bots on the nine other seats. They take last hits, clear camps, shop, fight for giants, defend and end the match.
- Keys can be changed. New ones: attack champions only, pings, show off.
- Recall and taunt animations for both champions. The game now has 69 sounds, all made from code.
- `pnpm match` plays matches between bots without a picture, `pnpm chaos` shakes out broken states with random players, `tools/look` takes pictures of any place at any minute, and `?match&minute=12` starts a match late.

### Changed

- The title screen became a lobby. The practice lane is still there.
- Performance numbers only appear on request, with `F2`.

### Fixed

- Sparks and splinters of hits were never visible, because they faced away from the camera.
- Units of both sides now have equal chances when they strike at the same moment.
- Champions struck down in the middle of a leap over a wall land beside it. A charge begun up there does too.
- Blink in the middle of a leap works. Before, the leap carried the champion back and Blink was gone.

## [0.2.0] - 2026-12-23

The game gets its face: a finished piece of the lane at the border of day and night, with two champions.

### Added

- Brannoch, the Tollkeeper, with all abilities: one-way gates, bracing and throwing back, a charge that stuns against walls, two closing gates.
- Champion choice on the title screen. The other champion waits in the lane as a sparring partner and can be switched off.
- Lane section on the dawn and dusk side: two towers with a warning line, waves of shieldhands and slingers, lamps, fences, trees, rocks, the sundial plaza, a practice corner.
- Light field: the border between day and night moves with a slider, lamps push the dark back, enemies outside of sight disappear in fog.
- Painted models with skeletons and animations for both champions and all minions, gates and towers.
- Effects and sounds for every ability, attack trails, hit flashes, cracks, dust, smoke.
- Bloom, colour grading, soft shadows, three quality levels, and a resolution that follows the graphics card.
- Performance test: 10 champions and about 60 minions in all quality levels, with a recommendation and a report to copy.
- Portraits and ability pictures made from the models. `pnpm forge` builds everything in `assets/`.

### Changed

- Minions step aside for champions of their own side.
- Champion health bars lie above minion bars, damage numbers fan out instead of covering each other.
- The training yard became the lane section.

### Fixed

- Units no longer turn left and right when several others stand in their way.

## [0.1.0] - 2026-12-23

First playable build: a training yard with Juno Marrable.

### Added

- Deterministic simulation at 60 ticks per second in a worker: movement, pathfinding, avoidance, attacks with wind-up and cancel, projectiles, damage pipeline, control effects, smoke that blocks sight.
- Juno Marrable with all abilities, the Talisman Blink, five kinds of straw figures to practise on.
- Mouse and keyboard controls with three casting modes, attack-move, buffered orders, free and following camera.
- Placeholder models, effects, generated sounds, ability dials, range previews, damage numbers.
- Training switches, pause menu with settings, performance panel with a report to copy.
- Checks: types, lint, unit tests, browser tests, endurance run of the simulation, GitHub workflow.

## [0.0.1] - Planning

### Added

- Project plan: game design, 20 champions, items, architecture, bot AI, art direction, decision log, roadmap.
- `USER_QUESTIONS.md` with recommended defaults.
- Working rules for coding agents in `AGENTS.md` and `CLAUDE.md`.

### Changed

- All questions answered: defaults everywhere, direct pushes to `main`, a test break after each milestone. The name Sunderlight is final.
