# Agent guide

**Sunderlight** is an original single-player 5v5 lane MOBA for the browser: TypeScript, three.js, static on Vercel.
One human plays with 4 allied bots against 5 enemy bots.

## Before you start

1. Read the status line in `ROADMAP.md`. **Write no game code before the user has given the GO for that milestone.**
2. Read the doc for the area you touch:

| Topic                                           | File                    |
| ----------------------------------------------- | ----------------------- |
| Rules, map, economy, numbers                    | `docs/GAME_DESIGN.md`   |
| Champion kits                                   | `docs/CHAMPIONS.md`     |
| Items                                           | `docs/ITEMS.md`         |
| Code structure, budgets, testing                | `docs/ARCHITECTURE.md`  |
| Bots                                            | `docs/BOT_AI.md`        |
| Models, effects, UI look, audio, asset pipeline | `docs/ART_DIRECTION.md` |
| Why things are the way they are                 | `docs/DECISIONS.md`     |
| What the user decided                           | `USER_QUESTIONS.md`     |

## Rules that must not break

1. **Original content only.** No names, kits, map layouts, items, icons, sounds or text from League of Legends or any other game. When something ends up looking like an existing one, change it.
2. **The simulation is pure.** `src/sim` imports nothing from outside itself and uses no DOM, `Math.random` or `Date`. Same seed and commands give the same result.
3. **Bots do not cheat.** Command interface only, team vision only, no hidden stats.
4. **Numbers live in `src/content`**, never in systems or UI. Times in seconds, distances in units.
5. **All damage goes through the damage pipeline.** All UI text goes through the text table.
6. **No allocation in hot paths** during a match: pool entities, effects and vectors.
7. **`assets/` is generated.** Change the script in `tools/forge` and regenerate.
8. **Every hitbox matches its effect.** What the player sees is what hits.
9. **No servers, API keys or paid services.** Licenses of dependencies must allow free redistribution.

## Working style

- Finish things. No stubs, no "coming soon", no silent TODOs. If something is postponed, write it into `ROADMAP.md`.
- Prefer building blocks over special cases. A second similar mechanic is the moment to extract one.
- Files stay under about 400 lines, one champion per folder.
- Look at what you built: start the game, take a screenshot, open it. Type checks do not find ugly or broken.
- Say plainly what was not verified. Real frame rate, mouse feel and sound need the user's machine.

## Commands

| Command | Purpose |
|---|---|
| `pnpm dev` | local game |
| `pnpm check` | types, lint and unit tests in parallel, a few seconds |
| `pnpm format` | fix formatting and simple lint findings |
| `pnpm build` | production build |
| `pnpm test:e2e --trace off` | browser tests against the last build, so build first |
| `pnpm match --seed 1 --log` | a whole match between bots at about 40 times the speed, with everything important that happened |
| `node tools/look/shoot.ts --time 600 --out /tmp/map -- 0,0 fight` | pictures of any place on the map at any minute, see the head of the file |
| `pnpm league --a veteran --b adept --count 24` | many matches on all cores: who wins, how long, champions, creep score, who stands idle |
| `pnpm brawl --a veteran --b adept --tweak '{"dodge":0.2}'` | 200 team fights in a few seconds: what is one skill worth? With `--champions`: who wins their fights? |
| `pnpm soak --minutes 5 --seed 1 --crowd 150` | simulation with random commands: finds broken states, measures ticks |
| `pnpm chaos --minutes 20 --seed 1` | ten champions with random items do random things on the big map: finds broken states when many effects meet |
| `pnpm forge juno gate` | builds models. Also `pnpm forge grounds` and `pnpm forge pictures` (portraits, icons, the item pictures need `pnpm forge items` first) |
| `pnpm film --out /tmp/a.png "key KeyQ; film 8 40"` | films an effect frame by frame with a stepped clock, with `--match "at=-40,60"` on the big map, see the head of `tools/film.ts` |

Test links like `?match&champion=juno&role=mid&minute=12` are listed in `docs/ARCHITECTURE.md`, `&minds` shows what the bots think. Forge needs Python 3.13 with `tools/forge/requirements.txt`, `FORGE_PYTHON` names the interpreter.

## Done means

- [ ] Works in the running game, seen in a screenshot or a test
- [ ] `pnpm check` is green, new rules have tests
- [ ] Budgets hold
- [ ] Bots can use it and play against it
- [ ] Docs, `ROADMAP.md` checkboxes and `CHANGELOG.md` updated in the same commit

## Adding a champion

Kit in `docs/CHAMPIONS.md` → data and script → ability tests → bot profile → model, rig, animation → effects and sound → icons and portrait → presets → headless matches → quality gate in `docs/ART_DIRECTION.md`.

## Git

Small commits, imperative subject lines, one topic each. Never commit secrets, caches or Python environments.

- Work on `main` and push directly, no pull requests (user decision, Q19).
- `main` is live. Run `pnpm check` and `pnpm build` before every push. Half-finished features stay unreachable for players until they work.
- Never force-push or rewrite `main`. If a push breaks the live game, fix or revert it first.
- The user handles Vercel. Do not create or change anything there.
