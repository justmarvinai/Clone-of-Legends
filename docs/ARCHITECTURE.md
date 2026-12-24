# Architecture

Everything runs in the player's browser. Vercel only serves static files, so there are no functions, no
database and no running costs.

## Stack

| Concern | Choice | Why |
|---|---|---|
| Language | TypeScript, strict | One language for sim, bots, client and tests |
| Build | Vite, pnpm | Fast reloads, content-hashed static output for Vercel |
| 3D | three.js, `WebGLRenderer` (WebGL2) | Runs everywhere, best with many meshes. See D-003 |
| Effects | custom GLSL | Full control of the look, own bloom and grading |
| UI | React, zustand, CSS Modules | Complex menus and shop. Health bars and text over units are drawn in WebGL |
| Audio | Web Audio API directly | Precise mixing, ducking and voice limits |
| Simulation | own TypeScript code in a Web Worker | Deterministic, headless, never blocks a frame |
| Physics, pathfinding | own 2D code | A MOBA is a 2D game drawn in 3D. A physics engine would only add weight |
| Assets | own Python workshop, run offline | Shapes, paint, rig and animation from code. See D-010 |
| Tests | Vitest, Playwright | Sim and balance in Node, real browser for the client |
| Format, lint | Biome | One fast tool, also enforces import boundaries |
| Saves | localStorage for settings, IndexedDB for history and mastery (M8) | Versioned |

## Big picture

```
  main thread                                   worker
 ┌──────────────────────────────┐   commands   ┌───────────────────────────┐
 │ input → intents              │ ───────────▶ │ sim (60 ticks/s)          │
 │ renderer, HUD, audio         │              │  systems, abilities, nav  │
 │ interpolates between ticks   │ ◀─────────── │ bots (issue commands)     │
 └──────────────────────────────┘  snapshots   └───────────────────────────┘
                                   + events            ▲ same code
                                            headless runner in Node (tests, balance)
```

- **Commands** are the only way to act: move, attack, cast, level up, buy, ping. Player and bots use the same type.
- **Snapshots** carry the state the player's team may know, as transferable typed arrays, once per tick.
- **Match view**: gold, scores, timers, shop and what the team sees, ten times a second (`worker/report.ts`). After the end the last one stays on screen.
- **Events** carry moments: hit, cast start, death, gold gained. Effects, sound and UI feedback hang off these.

Since the snapshot is filtered by vision, the client can never accidentally draw what the player should not see.

## Folders

```
src/
  sim/        rules engine. No DOM, no three.js, no React, no Math.random, no Date
    core/       loop, entities, seeded random, events, commands
    systems/    movement, combat, projectiles, status, vision, economy, structures, waves, jungle
    abilities/  shared building blocks (dash, line shot, zone, tether, wall)
    nav/        grid, any-angle A*, lane flow fields, local avoidance
  content/    data and scripts: champions/, items/, map/, armies/, monsters/, match/, talismans/, oaths/
  bots/       perception, planning, tactics, per-champion profiles
  worker/     hosts sim and bots, message protocol
  client/
    render/     scene, terrain, units, effects, fog, light field, camera, quality levels
    input/      key bindings, targeting, casting modes
    audio/      mixer, voices, music states
    ui/         menus, champion select, HUD, shop, scoreboard, settings
    game/       match session: worker, snapshots, performance and damage meters
    app/        startup, screen flow, saves
tools/
  forge/      Python: models, animation, textures. Browser page: icons, portraits
  headless/   match runner, league and fights between bot levels, endurance runs
  look/       pictures of any place on the map at any minute of a real match
  film.ts     frame by frame pictures of the running game
assets/       generated files that ship. Vite lists them at build time. Never edited by hand
tests/        e2e/, perf/ (unit tests sit next to the code)
```

Allowed imports: `sim` → nothing outside `sim`. `content` → `sim`. `bots` → `sim`, `content`.
`worker` → those three. `client` → `content` (data only), shared protocol types, never sim internals. Enforced by `src/boundaries.test.ts`.

## Simulation

- **60 ticks per second**, fixed. Vision updates at 10 Hz. Each bot decides about 8 times per second, spread over ticks.
  The rate is one constant and all data is in seconds, so it can change.
- Who acts first in a tick is random, otherwise one side would win every even duel (D-017).
- Entities are plain objects with typed components. We have around 200, so clarity beats an ECS library.
- System order per tick: commands → bots → status → movement → casts and attacks → projectiles → damage → deaths → economy → waves → vision → snapshot.
- **Damage goes through one pipeline** with hook points (before, after mitigation, on hit, on takedown). Items, Oaths and passives register there.
- Abilities are data plus a small script composed from shared building blocks. New mechanics become building blocks, not special cases.
- Seeded random only. A match is its seed plus the command log, which gives us bug reproduction and replays.
  A map can have a `lead`: seconds that are simulated before the player joins (performance scene).
  Replays are guaranteed on the same browser engine only, because engines differ in trigonometry:
  the same seed has a different winner in Node and in Chromium after half an hour.

### Pathfinding

0.5-unit grid (520 × 340 cells) with clearance values per unit size. A* on the grid, then line-of-sight smoothing.
Lane minions follow precomputed flow fields. Temporary walls (Brannoch) mark cells and trigger
re-paths nearby only. Path requests have a per-tick budget.

- **Structures** press their round shape into the grid (`NavGrid.occupy`) and free it when they fall. Sight ignores them.
- `nearestWalkable` never answers with a pocket too small to leave. Whoever ends up in one anyway walks out by itself.
- **Sight** has its own grid (`nav/sight.ts`): rock, brush and closed gates block it. Each team's view is one bit field.

## Rendering

- Fixed-angle perspective camera, so culling is simple and hidden sides cost nothing.
- **Light field** (`render/world/field.ts`): one small texture holds daylight, lamp light and what the team sees. Every material of the world samples it.
  The single sun only gives direction and shadow, its colour comes from the field. Moving the border of day and night costs nothing.
- **Champions**: skinned meshes. Clips are baked into tables when a match loads, and poses are blended in our own code.
- **Minions**: one draw call per kind. Their poses go into a texture that the vertex shader reads (`units/crowd.ts`).
- **Ground**: four paintings mixed by weight and height, the sundial on top. Scenery is instanced per kind, plants per square and thinned out by quality.
- One shadow-casting sun, snapped to texels, covering only the visible area.
- **Effects**: pooled, instanced particles, streaks, ribbons, ground marks. No allocation during play.
  Each champion has one script in `render/effects/champions/`, built from `EffectKit`. A script can draw its own shots (`shots`),
  like Nim's spinning coin. Solid things that belong to an effect, such as stone sheep, tombs or bony soldiers, are instanced
  models from `effects/pieces.ts`, one draw call per kind.
- **Who is loaded**: `content/lineup.ts` tells from the seed alone who will sit on the free seats, so the picture knows all ten champions
  before the match begins. `render/files.ts` then fetches only their models, pictures and pieces.
- **Models travel packed**: the build zips every `.glb` (`packModels` in `vite.config.ts`), the browser unpacks them with its own tools.
- **Picture chain** (`render/post.ts`): world in half-float with multisampling → bloom in 5 steps → own tone curve, grading, vignette, grain → bars and numbers in full resolution on top.
  Colours above 1 glow. Materials of the world must not convert colours themselves.
- **Quality**: Low, Medium and High differ in resolution, samples, shadow size, bloom and plants, never in what can be seen of a fight.
  `ResolutionGovernor` lowers the resolution when the graphics card falls behind.
- **Big map**: rock faces, ground and plants are built in squares when a match loads, and only squares near the picture are drawn.
- **Shadows** are drawn from simpler shapes with a quarter of the triangles, which lie behind the full shape in the same file (`shadows.ts`,
  made by `tools/forge/outline.ts`). Every second reed of a brush throws one. Nobody sees the difference.
- All shaders are compiled during loading. First cast of an ability must not stutter.

## Test links

`?yard&champion=brannoch` opens the practice lane. `?match` opens a match without the lobby, with any of `champion`, `role`
(`high`, `wild`, `mid`, `low`, `support`), `side` (`dawn`, `dusk`), `talismans`, `oaths`,
`difficulty` (`novice`, `adept`, `veteran`, `master`), `seed`, `minute` and `at`.
With `minute=12` bots play all ten seats up to that minute, then the player takes over. `at=-40,60` puts the champion there.
`minds` shows what the bots think, see `docs/BOT_AI.md`.

## Performance budgets

| Budget | Target |
|---|---|
| Frame rate, integrated laptop graphics, 1080p, Medium | 60 fps, worst 1% above 45 |
| Frame rate, mid-range gaming PC, High | 144 fps |
| Draw calls / triangles in a teamfight | ≤ 300 / ≤ 600k |
| Sim tick, 99th percentile | ≤ 4 ms |
| Main-thread script per frame | ≤ 5 ms |
| Input to visible reaction | ≤ 50 ms average |
| Download until menu / until match | ≤ 4 MB / ≤ 20 MB |
| Everything | ≤ 45 MB |
| Memory | ≤ 700 MB |

Champion assets load only for the ten in the match. Dynamic resolution keeps the frame rate if the GPU falls behind.

## Hosting

- Static build. `vercel.json` sets long-lived caching for hashed files and security headers. They forbid WebAssembly and code from text,
  so neither may be used in the browser. `pnpm preview` and the browser tests send the same headers.
- Hobby includes 100 GB transfer a month: about 4,000 first visits at 25 MB each. Returning players load almost nothing.
- Hobby is for personal, non-commercial use.
- Assets are generated on a dev machine and committed. Vercel never needs Python.
- `main` is production, so every push goes live. Nothing is pushed without a green `pnpm check` and `pnpm build`.
- Files of an old version are gone as soon as a new one is live. A page that was open all the time notices when a start fails, loads itself again
  and goes on with the chosen match (`src/client/app/renew.ts`). Downloads are tried three times.
- The user owns the Vercel project. The repo only provides a standard Vite build and `vercel.json`.

## Testing

| Layer | What it proves |
|---|---|
| Unit | formulas, targeting, status rules, item effects, pathfinding |
| Champion | each ability does what its description says, in a scripted scene |
| Determinism | same seed and commands give the same state hash |
| Headless matches | full bot games end, no stuck units, no NaN, tick budget holds |
| Balance | `pnpm league`: whole matches between two levels, with win rates, length, gold curves, champions and idle time. `pnpm brawl`: hundreds of team fights in a minute, to measure what a single skill is worth |
| Browser | lobby, start, shop, scoreboard, practice lane, without console errors. Never against a server that is already running |
| Visual | screenshots of fixed scenes, looked at by the agent and compared |
| Performance | scripted teamfight. Real FPS needs a real GPU, so the player confirms it (dev overlay copies a report) |

Independent checks run in parallel. The default check should stay under about a minute, and large balance runs are separate.
