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

**D-004 · Assets from scripted Blender, committed to the repo.** *Checked during planning*: `bpy` 5.3.1 installs from PyPI in the dev container.
A test figure was sculpted, remeshed, reduced, rigged with automatic weights, path-traced (512 px in about 5 s on 4 cores) and exported to glTF.
*Alternative*: generating meshes in the browser. Rejected: no baking, weaker tools, slower loading.

**D-005 · Simulation at 60 ticks per second in a worker.** *Why*: responsiveness is pillar 1, and there is no network to save on.
*Fallback*: 30 ticks with the same data if the tick budget is missed on weak laptops.

**D-006 · Own simulation, movement and pathfinding.** *Why*: needs to be deterministic, headless and tuned for click-to-move. General physics engines solve other problems.

**D-007 · Bots are skilled, not boosted.** *Why*: beating stat-inflated bots is not satisfying. *Cost*: much more AI work, planned as its own milestone.

**D-008 · Bases west and east.** *Why*: fits wide screens, equal view for both teams, and gives the map its own identity.

**D-009 · Direct pushes to `main`.** The user's choice. *Why*: one developer, fast feedback, always one current version to test.
*Cost*: every push goes live, so checks and a production build must pass locally first.
