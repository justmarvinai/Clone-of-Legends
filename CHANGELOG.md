# Changelog

Format: [Keep a Changelog](https://keepachangelog.com). Versions: `0.<milestone>.<patch>` until 1.0.

## [Unreleased]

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
