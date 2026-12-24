# Decisions

Short log of choices that would be expensive to change. Add new entries at the end and never rewrite old ones.
Mark an entry *superseded by D-xxx* instead.

**D-001 · Original game, not a copy.** Genre rules are free to use. Names, characters, kits, map layout, items, art, UI and
sound are our own. *Why*: the brief asks for original characters and names, and copying the rest would be both a legal risk and a weaker game.

**D-002 · Static site, simulation in the browser.** *Why*: single-player needs no server, Vercel Hobby stays free, no network lag.
*Cost*: saves stay on one device unless we add cloud saves.

**D-003 · three.js with `WebGLRenderer`, not `WebGPURenderer`.** *Why*: a [three.js forum report on r183](https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904)
measured the WebGPU renderer about 2× slower on scenes with many meshes, on both backends, which is our case. WebGL2 also covers more machines. *Revisit*: at the start
of M7 with our own scene. Rendering sits behind our own layer to keep that possible.

**D-004 · Assets from scripted Blender, committed to the repo.** *Superseded by D-010 in how, not in what.* *Checked during planning*: `bpy` 5.3.1 installs from PyPI in the dev container.
A test figure was sculpted, remeshed, reduced, rigged with automatic weights, path-traced (512 px in about 5 s on 4 cores) and exported to glTF.
*Alternative*: generating meshes in the browser. Rejected: no baking, weaker tools, slower loading.

**D-005 · Simulation at 60 ticks per second in a worker.** *Why*: responsiveness is pillar 1, and there is no network to save on.
*Fallback*: 30 ticks with the same data if the tick budget is missed on weak laptops.

**D-006 · Own simulation, movement and pathfinding.** *Why*: needs to be deterministic, headless and tuned for click-to-move. General physics engines solve other problems.

**D-007 · Bots are skilled, not boosted.** *Why*: beating stat-inflated bots is not satisfying. *Cost*: much more AI work, planned as its own milestone.

**D-008 · Bases west and east.** *Why*: fits wide screens, equal view for both teams, and gives the map its own identity.

**D-009 · Direct pushes to `main`.** The user's choice. *Why*: one developer, fast feedback, always one current version to test.
*Cost*: every push goes live, so checks and a production build must pass locally first.

**D-010 · Own asset workshop instead of Blender.** Models are distance fields in Python, meshed, painted per texel and written as GLB by our own code.
*Why*: the shapes themselves know colour, folds, edges and bones, so paint and weights come out right without baking or repair work. A champion builds in under
half a minute, the result is the same byte for byte, and 1 GB of Blender is no longer needed. *Cost*: our own mesher, painter and exporter to maintain, about 1,600 lines.

**D-011 · Own picture chain instead of a post-processing library.** *Why*: bloom, tone curve, grading, vignette and the red edge when hurt fit into one last pass, bars and
text stay sharp at any resolution, and measuring the graphics time stays simple.

**D-012 · Minions step aside for champions of their own side.** *Why*: with everybody solid, melee champions spun around behind their own wave. Enemy minions still block, so waves keep their meaning.

**D-013 · Structures are part of the walk grid.** *Why*: units used to push around towers on their own and got stuck when a goal lay straight behind one.
Now every path leads around them, and walking to hit one ends at its near side.

**D-014 · Walls crumble from minute 18.** *Why*: one in five bot matches lasted longer than 38 minutes. More damage to structures ends stalemates without changing any fight.
It began at minute 26 in M3. The better bots of M4 defend better, so it starts earlier now and grows faster. Beacons that fall after 26:00 stay dark for the same reason.
Since 0.5.0 bots defend an open Daywell to the last, which made even matches six minutes longer. Walls now crumble by 34% per minute instead of 20%.

**D-015 · High Road is north for both sides.** *Why*: "my left lane" would mean something else for each team, and pings, minimap and text talk about the same place.

**D-016 · Bots play the same seats as the player.** A match can start at any minute, with bots on all ten seats until the player takes over.
*Why*: late-game situations can be tested in seconds, by hand and by scripts.

**D-017 · A coin decides every tick who acts first.** *Why*: waves march in step and strike in the same tick. With a fixed order one side won every even duel
between minions, its middle wave always pushed, and it won 61% of 57 matches. Taking turns was no better, because the blows fall at regular ticks.

**D-018 · Bot levels differ in what they see, aim, time and plan, all in one file.** *Why*: `skill.ts` is the only place that knows levels, so the league can change
one single skill and measure what it is worth. In team fights no skill alone moves the result by more than about 5%, only all of them together make a level.

**D-019 · Whoever cannot move squeezes past others.** *Why*: two champions in a narrow passage could block each other for over a minute, and a Lantern could close a path.
Bodies still count in fights, because it takes 0.6 s without any progress.

**D-020 · Waves spread their blows, and bots watch who will strike when.** *Why*: every minion chose the closest enemy in the same moment, so up to one in six
went from healthy to dead at once. Nobody could last-hit those, neither bots nor people. Now friends who are already busy with a target make it less attractive,
and everybody starts to strike in a rhythm of its own.

**D-021 · The Hearth sends everybody off with a wind.** *Why*: the way back to the lane was the dullest part of a match, about 25 s without a decision.
It ends with the first blow, so it never decides a fight.

**D-022 · Shadows are drawn with simple shapes from the forge.** *Why*: shadows doubled the triangles of a fight. The first solution simplified models in the browser with
a WebAssembly helper, which the security rules of the live site forbid. Now every model carries its simple shape in the file, and the browser only picks it.

**D-023 · Ten different champions in every match.** *Why*: with mirrored teams it was hard to tell friend from enemy, and win rates of champions said nothing.
Bots choose seats by what they are good at, the player's choice comes first.

**D-024 · Models are packed when the game is built.** *Why*: hosts compress scripts but not 3D files. Packed models save a fifth of the download, and the browser unpacks
them with what it has built in.
