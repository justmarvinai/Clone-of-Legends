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
| **Team captain** | 1 Hz | objective, group, defend, siege, retreat, end it |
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

## Where it is (`src/bots`)

| File | Job |
|---|---|
| `director.ts` | runs ten bots spread over the ticks, gives each side its level, leaves out humans |
| `senses.ts`, `threats.ts` | what a team sees, remembers and hears: positions, health, used cooldowns, camps, shots and wind-ups |
| `influence.ts`, `estimate.ts` | who rules where, and how a fight would probably end |
| `captain.ts`, `defence.ts`, `pings.ts` | the plan of the team: lanes, push, giants, gather, defend, end it. The wishes of the player |
| `jobs.ts` | the plan of one bot: lane, side lane, camp, gank, assist, help, objective, ward, home |
| `think.ts`, `fight.ts`, `lane.ts`, `minions.ts`, `wild.ts`, `siege.ts`, `wards.ts`, `shopping.ts` | what is done eight times per second |
| `obstacles.ts` | plates that stop shots and rings that throw back: shoot past, walk around |
| `hands.ts` | every tick: step out of a shot, step around between two attacks, strike in time |
| `skill.ts` | the four levels and the temperaments. The only place where levels differ |
| `profiles/` | how each champion is played: combos, poke, escape, help, builds |

Things worth knowing:

- **Leaving a base in time is worth more than any trick in a fight.** Teams that only answered the first blow on a
  building lost matches with 10,000 gold ahead. From Veteran on, three enemies on their way to the base are an alarm.
- Whoever is far away takes the way over the own Hearth when recalling is faster than walking.
- A tower falls without a wave when enough healthy champions stand there and hardly anybody defends (`siege.ts`).
- **Ending it is a sum.** Two fallen enemies are worth nothing when they are back before the group has crossed the map. Masters compare
  the way with the respawn times on the scoreboard, and then walk past every wave. Enemies far away only count once no recall helps them.
- The open Daywell is defended as long as an enemy stands in front of it (`lastStand`), not only for the seconds after a blow.
- Hunting in the camps of the others and swapping sides of the map looked clever and lost matches. Both are gone.
- **Two rules that hand over at a line make bots sway**, eight times a second. Put a limit on one goal instead (`POST` in `lane.ts`), or remember
  the last decision for a moment (`waryUntil`). `pnpm league` reports everybody who walks for ten seconds outside a lane and gets nowhere.
- With three enemies down, a good team ends the match instead of going shopping, even when it is hurt. An open Daywell in
  reach always comes first (`lastBlow`), then an unguarded building of the base (`openPrize`).
- A hunter without a camp hides next to a lane instead of waiting at an empty one (`lurk`).
- **An attack order goes on by itself**, even at the next enemy after the target has fallen. Whoever wants to wait has to
  lower the weapon (`bot.rest`). Forgetting that cost a third of all last hits for a whole milestone.
- Last hits are counted, not guessed: `harmUntil` adds up the raised arms and flying stones that will land before the own blow.
- **Nobody appears twice in a match.** `src/content/lineup.ts` seats ten different champions, mostly in roles they like.
- **Doubles** (Nim's) look real to bots as well. Each bot decides once whether it falls for one, by its level (`trusting`), and even then
  only until the double has lost most of its health. The simulation tells bots nothing a player could not see.
- Barrows of Dunmarrow cannot be hurt. Bots walk onto them for a moment when nobody is near, as a player would (`wards.ts`).
- An order never names an enemy the team does not see. A test listens to every order for two and a half minutes.

### Looking into their heads

`?match&minds` shows the plans of both teams, the job of every bot with its best alternatives, its odds in a fight, and
the danger map of one side. It shows both sides, so it is for development and not linked anywhere.

## Difficulty

| | Novice | Adept (default) | Veteran | Master |
|---|---|---|---|---|
| Reaction | 550 ms | 380 ms | 300 ms | 200 ms |
| Aim | wide, no lead | uneven, leads a little | decent, leads half | precise, leads fully |
| Shots stepped out of (chance) | 10% | 20% | 34% | 80% |
| Steps between attacks | hardly | sometimes | often | always |
| Combos | single spells | basic | full | full, tracks cooldowns |
| Fights it takes | nearly any | fair ones | fair ones | those it expects to win |
| Map play | stays in lane | answers fights, hunts, wards a little | rotates, sets up objectives, ends matches | leaves lost duels in time, watches respawn times, marches to end it |
| Tower dives | never on purpose | when obvious | calculated | coordinated |
| **Measured**: creep score at 10:00 | 38 | 45 | 52 | 57 |
| **Measured**: dodged shots per bot and match | 2 | 6 | 17 | 57 |

The exact numbers are in `src/bots/skill.ts`. A wave gives a lane about 120 minions in ten minutes, so a player who farms well stays ahead of all of them.

Each bot also has a **temperament** (cautious, steady, bold, roaming) so matches differ, and makes believable mistakes
such as overextending or arriving late, more often at lower levels.

## Allied bots

- Follow pings: attack, danger, on my way, assist, defend, objective. They answer with a ping when they decline.
- Leave last hits and jungle camps to the player. Do not steal kills on purpose.
- Peel for a fed player and join fights the player starts if the estimate is not hopeless.

## How we measure it

Every lineup is played twice with sides swapped, so the levels decide and not the champions.

| Target | Measured with 0.5.0 (ten different champions) |
|---|---|
| Each level beats the one below in 75–90% of matches | Master 31 of 40 (78%), Veteran 22 of 24 (92%), Adept 14 of 16 (88%) |
| Matches last 18–38 minutes, none stuck | 128 matches, 30 minutes on average, 11 over 38 (longest 43), all with a winner. Even matches: Adept 27, Veteran 33 |
| Win rate of every champion in even matches 45–55% | 40–56% in 112 even matches, each ±5. Brannoch at the bottom, the next ones are at 44% |
| Both sides win equally often | dawn 52 of 112 even matches |
| Nobody stands still for more than 3 s without a reason | longest pause per bot and match: 4 s in the middle, 6 s for one in ten, 11 s at most, nearly always waiting for a wave, a camp or friends |

Novice is meant for the first matches ever, so the big step to Adept is fine. Fine tuning follows in M9, with more champions.
The final word is the player's: is Adept beatable but alive, is Master hard but fair?
