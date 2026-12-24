# Bot AI

Goal: opponents that feel like decent human players. They punish mistakes, can be outplayed, and never cheat.

## Hard rules

1. Bots act only through the command interface the player uses.
2. Bots know only what their team can see, plus memory of what they saw.
3. Same gold, XP, stats and cooldowns at every difficulty. Difficulty changes **skill**, not numbers.
4. Human limits: reaction delay, aim error, limited actions per second, limited attention.

There is no boosted level above Master (`USER_QUESTIONS.md` Q7).

## Layers

| Layer | Rate | Decides |
|---|---|---|
| **Team captain** | 1 Hz | objective, group, defend, siege, retreat, trade sides of the map |
| **Role planner** | 2 Hz | lane, freeze or push, roam, clear route, gank, recall, buy, ward |
| **Tactics** | 8 Hz | trade, all-in, poke, peel, disengage, tower dive, target choice |
| **Execution** | up to 60 Hz | spacing, kiting, last-hit timing, aiming, dodging, combos |

Planning uses **utility scores** with a little inertia so bots do not flip-flop. Every decision stores its scores,
and a debug overlay shows why a bot did something.

### Shared tools

- **Memory**: last seen position, time, health, level, items, used cooldowns, decaying in confidence.
- **Influence map**: a coarse grid of ally and enemy strength, tower danger and vision. Answers "is it safe there?".
- **Fight estimate**: compares burst, sustained damage, control, health and cooldowns of everyone in reach over about 5 s,
  with minions and towers. Drives engage and retreat.
- **Threat list**: visible enemy skillshots and zones, with time to impact. A bot may dodge only after its reaction delay.
- **Champion profile**: combos, preferred range, power spikes, when to use the ultimate, how to play around the unique mechanic.

## What exists since M3

Simple bots with one skill level (`src/bots/skill.ts`), good enough to finish whole matches:

- `director.ts` runs all bots spread over ticks, `senses.ts` holds what a team sees and remembers.
- `lane.ts`: stand behind the own wave, last hits, poke, push. `wild.ts`: camps, looks for chances in lanes.
- `team.ts`: push, defend, Siegeback, Colossus, Eclipse, chosen once a second by strength and distance.
- `fight.ts` and `strength.ts`: who would win here, whom to hit, when to leave. `shopping.ts`: item lists per champion and role.
- Champion profiles in `profiles/` say how to use each ability.
- They go home for health, or once enough new gold has come in, and boast now and then after a takedown.

Known limits, all planned for M4: they hardly dodge, do not ward with a plan, ignore pings, and do not work together in fights.

## Difficulty

| | Novice | Adept (default) | Veteran | Master |
|---|---|---|---|---|
| Reaction | 550 ms | 350 ms | 260 ms | 210 ms |
| Aim error at full range | large | medium | small | very small, leads targets |
| Skillshots dodged | 10% | 35% | 55% | 70% |
| Creep score at 10:00 | 35 | 55 | 72 | 85 |
| Combos | single spells | basic | full | full, tracks cooldowns |
| Map play | stays in lane | answers fights | rotates, sets up objectives | trades, baits, punishes missing enemies |
| Tower dives | never | when obvious | calculated | coordinated |

Each bot also has a **temperament** (cautious, steady, bold, roaming) so matches differ, and makes believable mistakes
such as overextending or arriving late, more often at lower levels.

## Allied bots

- Follow pings: attack, danger, on my way, assist, defend, objective. They answer with a ping when they decline.
- Leave last hits and jungle camps to the player. Do not steal kills on purpose.
- Peel for a fed player and join fights the player starts if the estimate is not hopeless.

## How we measure it

- Headless leagues: each level beats the one below in 75–90% of matches.
- Matches end within 18–38 minutes, with none stuck.
- Every champion's win rate in even bot matches is 45–55%, over enough matches to be meaningful.
- No bot stands idle for more than 3 s without a reason in its log.
- The final word is the player's: is Adept beatable but alive, is Master hard but fair?
