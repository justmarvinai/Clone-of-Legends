# Roadmap

**Status: M5 is finished and waits for the test break. M6 starts after the user's GO.**

The first public release is the full game, not a prototype. Milestones are build order. The riskiest things come first:
does it _feel_ right (M1), does it _look_ right (M2), is it _fun against bots_ (M4).

Each milestone ends with a playable build on `main`, all checks green, updated docs, a changelog entry
and a **test break**: the user gets a short checklist, plays, and gives feedback before the next milestone starts.

|         | Milestone        | Result                                              |
| ------- | ---------------- | --------------------------------------------------- |
| **M0**  | Plan             | Design, architecture, questions                     |
| **M1**  | Feel             | One champion that is a joy to move and fight with   |
| **M2**  | Look             | Two finished champions on a finished piece of map   |
| **M3**  | Match            | A complete match from first wave to victory         |
| **M4**  | Opponents        | 5v5 against bots that play the whole game           |
| **M5**  | Roster I         | 10 champions                                        |
| **M6**  | Roster II        | 20 champions                                        |
| **M7**  | World            | Final map, creatures, effects, music and sound      |
| **M8**  | Around the match | Menus, champion select, tutorial, training, history |
| **M9**  | Mastery          | Bots at all four levels, balance                    |
| **M10** | Release          | Performance, compatibility, polish, 1.0             |

---

## M0 · Plan

- [x] Check the stack: Vercel limits, renderer choice, headless rendering, Blender pipeline
- [x] Game design, champions, items, architecture, bot, art and quality docs
- [x] Questions with defaults
- [x] Answers received and docs updated
- [x] GO for M1

## M1 · Feel

- [x] Project setup, checks, CI, Vercel-ready build
- [x] Simulation core: ticks, worker, commands, snapshots, seeded random, determinism test
- [x] Movement, pathfinding, unit avoidance
- [x] Attacks with wind-up and cancel, projectiles, damage pipeline, control effects
- [x] Ability building blocks, Juno Marrable fully playable with simple shapes
- [x] Camera, controls, casting modes, indicators, input buffering
- [x] Headless runner, dev overlay (fps, tick time, input delay)
- [x] GO for M2 (no notes on feel or performance yet, so both are asked again after M2)

Checked here: ticks 0.1 ms at the 99th percentile in the yard and 3.2 ms with 162 units. Input delay 28 ms on average from
key press to finished picture at 60 fps, with drawing switched off. Still open: feel, real frame rate and sound on the user's computer.

_Done when_: kiting target dummies feels crisp to **you**, input delay is ≤ 50 ms on average, ticks are ≤ 4 ms at the 99th percentile.

## M2 · Look

- [x] Asset workshop: shapes, paint, rig, animation, grounds, portraits and icons from code (`pnpm forge`)
- [x] World shading, moving light boundary, lamps, shadows, fog of war, grading, three quality levels
- [x] Juno and Brannoch finished: model, animation, effects, icons, portrait, sounds (spoken barks follow with all voices in M7)
- [x] One lane section of final quality, on dawn and dusk side, with towers and both minion types
- [x] Performance scene: 10 champions, 60 minions, many effects, with a result to copy
- [x] GO for M3 (still no notes on style, feel, sound or performance, so they are asked again after M3)

Checked here: 70 to 90 draw calls in the lane, 1 ms per tick at the 99th percentile in the performance scene. The sparring partner is a stand-in until the bots of M4.
Towers shoot and take damage, but they do not fall yet (M3). Open until the test break: the style, real frame rate, sound.

_Done when_: you approve the style, and the performance scene meets its budget on your computer.

## M3 · Match

- [x] Whole map with final collision, already with landscape, scenery and light (final art pass in M7)
- [x] Waves, towers, Beacons, Daywell, win and loss
- [x] Gold, XP, levels, respawn, recall, shop, all items
- [x] Jungle camps, buffs, Siegeback, Colossus and Sigils, Eclipse, with models, animation, effects and sounds
- [x] Vision, brush, Lanterns, Talismans, Oaths
- [x] HUD, minimap, scoreboard, kill feed, pings, lobby, end screen
- [x] Key to attack champions only
- [x] Simple bots on all other seats, headless match runner
- [x] Test break: the user gave the GO for M4, without notes on M3

Checked here: 100 headless matches (seeds 101 to 200), all with a winner and without an error. They last 31 minutes on average (18 to 42,
eight of them over 38), dawn wins 51 and dusk 49. More than four simulated hours of ten champions with random items doing random things
leave no broken state. In the running game: a match from the lobby to victory and to defeat, a Colossus fight with the choice of a Sigil,
the market, pings and the minimap. A tick with all bots takes 1.9 ms at the 99th percentile. At most 135 draw calls and 590k triangles in
a large fight, 13.8 MB to download. Open until the test break: feel, style, real frame rate, sound.

_Done when_: a match can be played from start to victory screen, and 100 headless matches with simple bots finish without errors.

## M4 · Opponents

- [x] Perception, memory, influence map, fight estimate
- [x] Laning, last hits, trading, spacing, dodging, combos
- [x] Jungle routes, ganks, roaming, objectives, sieges, retreats
- [x] Shopping by situation, warding, reactions to pings
- [x] Decision overlay (`?match&minds`) and headless league (`pnpm league`, `pnpm brawl`)
- [x] 4 more champions, so there are 6 and every role is covered: Ysolde, Kessrith, Vespera, Oona
- [x] Four difficulties in the lobby
- [x] Test break: the user reported that no match could be started on the live site (fixed) and gave the GO for M5

Checked here: 288 headless matches between all levels, every one with a winner, 27 minutes on average. Master beats Veteran in 85% of 72,
Veteran beats Adept in 74% of 72, Adept beats Novice in 96% of 24. Ten champions with random items doing random things for 100 simulated
minutes leave no broken state. A tick takes 1.4 to 2.3 ms at the 99th percentile. The largest fights found, inside a base, reach 151 draw calls and 553k
triangles. The whole game is 19 MB to download, so from M5 on a match only loads the champions that take part.
Open until the test break: whether Adept is a fair opponent for a person, feel, real frame rate, sound.

_Done when_: a 5v5 against Adept bots is a real game, with champions appearing on both teams until M6 fills the roster.

## M5 · Roster I

- [x] Champions 7–10 complete, with bot profiles: Dunmarrow, Nim, Okko, Bastian
- [x] A match loads only the champions that take part
- [x] Production time and quality checks per champion refined (`docs/ART_DIRECTION.md`, "How a champion gets made")
- [ ] Test break: GO for M6

Checked here: 128 headless matches on the final numbers, every one with a winner, 30 minutes on average, 27 at the default level. Master beats
Veteran in 78% of 40, Veteran beats Adept in 92% of 24, Adept beats Novice in 88% of 16. Ten champions with random items doing random things for
an hour leave no broken state. A tick takes 1.7 ms at the 99th percentile. The largest fights found reach 158 draw calls and 349k triangles.
About 16 MB to download until the first step. The browser tests run with the security rules of the live site.
For M9: Brannoch wins only 40% of even matches, and two teams of Veterans need 33 minutes, one more than planned.
Open until the test break: whether the four new champions are fun, feel, real frame rate, sound.

_Done when_: ten different champions fill a match, each passing the quality gate.

## M6 · Roster II

- [ ] Champions 11–20 complete, with bot profiles

_Done when_: 20 champions, no two feel alike, win rates in bot matches between 43% and 57%.

## M7 · World

- [ ] Final map art, props, water, weather, ambient life
- [ ] All creatures and structures, destruction, Colossus and Eclipse presentation
- [ ] Full effects pass, adaptive music, complete sound set, announcer

_Done when_: no placeholder is left in a match.

## M8 · Around the match

- [ ] Main menu, champion select, Oath and item presets, loading screen
- [ ] End screen with graphs, history, mastery
- [ ] Guided first match, training ground
- [ ] Settings: graphics, controls, audio, interface, accessibility

_Done when_: a newcomer gets from the link into a first match without help.

## M9 · Mastery

- [ ] Four difficulty levels tuned against each other
- [ ] Balance from large headless leagues: champions, items, Oaths, objectives, match length
- [ ] Your feedback from real matches

_Done when_: targets in `docs/BOT_AI.md` are met, and you find Adept beatable and Master hard but fair.

## M10 · Release

- [ ] Load time, memory over several matches, weak hardware
- [ ] Browser and screen size matrix, error handling, graphics context loss
- [ ] Final polish list, release notes, 1.0 on Vercel

_Done when_: all budgets in `docs/ARCHITECTURE.md` hold, and there are no known serious bugs.

---

## Main risks

| Risk                                | Plan                                                                                                |
| ----------------------------------- | --------------------------------------------------------------------------------------------------- |
| Scripted art looks generic          | Proven on two champions in M2 before mass production, looked at from the game camera, your approval |
| Bots feel dumb or robotic           | Own milestone after the match works, decision overlay, league measurements, your matches            |
| Too slow on laptops                 | Performance scene from M2 on, budgets checked every milestone                                       |
| 20 champions become repetitive      | One unique idea each, shared building blocks, per-champion quality gate                             |
| No real graphics card or audio here | Dev overlay report and a play-test checklist for you                                                |

## Later, not in 1.0

Swift mode, more champions, other maps, replays with free camera, cloud saves, more languages.
