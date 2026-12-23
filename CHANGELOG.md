# Changelog

Format: [Keep a Changelog](https://keepachangelog.com). Versions: `0.<milestone>.<patch>` until 1.0.

## [Unreleased]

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
