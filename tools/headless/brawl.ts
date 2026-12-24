/**
 * Fights in the middle of the map, five against five with equal gold. Takes seconds instead of minutes, so it shows
 * what a single skill is worth when it comes to blows.
 *   pnpm brawl --a veteran --b adept --count 200
 *   pnpm brawl --a adept --tweak '{"dodge":1}' --b adept --count 400 --level 9
 *   pnpm brawl --b veteran --champions             which champions win their fights?
 */
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { Director } from '../../src/bots/director.ts';
import { fillTeams } from '../../src/bots/lineup.ts';
import type { Level, Skill } from '../../src/bots/skill.ts';
import { content } from '../../src/content/index.ts';
import { TICK_RATE } from '../../src/sim/core/constants.ts';
import { World } from '../../src/sim/core/world.ts';

interface Plan {
  a: Level;
  b: Level;
  tweak: Partial<Skill>;
  level: number;
  seconds: number;
}

interface Outcome {
  /** Fallen on the other side and on the own side. */
  kills: number;
  deaths: number;
  /** Share of health that is left on each side. */
  left: number;
  theirs: number;
  /** Damage to champions on each side. */
  dealt: number;
  taken: number;
  dodged: number;
  dodgedBy: number;
  /** Champions of both sides, the own one first. */
  crews: [string[], string[]];
}

/** At this minute teams walk together. */
const START = 900;

function brawl(seed: number, { a, b, tweak, level, seconds }: Plan): Outcome {
  const side = (seed % 2) as 0 | 1;
  const world = new World(content, { seed, map: 'meridian' });
  // The same ten people on both sides of the comparison: every pair of seeds swaps the levels.
  fillTeams(world, seed >> 1);
  const director = new Director(world, seed, {
    levels: side === 0 ? [a, b] : [b, a],
    tweaks: side === 0 ? [tweak, {}] : [{}, tweak],
  });
  const step = () => {
    world.events.length = 0;
    director.update(world);
    world.step();
    director.listen(world);
  };
  world.tick = START * TICK_RATE;
  for (const unit of world.heroes) {
    world.setLevel(unit, level);
    unit.hero!.gold += 420 * level;
  }
  for (let i = 0; i < 90; i++) step();
  world.heroes.forEach((unit, i) => {
    const home = world.map.match!.hearths[unit.team as 0 | 1];
    const far = 13 / Math.hypot(home.x, home.y);
    const place = (i % 5) - 2;
    const spot = {
      x: home.x * far - home.y * far * place * 0.13,
      y: home.y * far + home.x * far * place * 0.13,
    };
    world.grid.nearestWalkable(spot.x, spot.y, unit.def.radius, unit);
    unit.path.length = 0;
    unit.cast = null;
    unit.health = unit.stats.health;
    unit.mana = unit.stats.mana;
    unit.hero!.deaths = 0;
  });
  // Nothing else to do here than to fight.
  for (const team of director.teams) {
    team.set({ kind: 'gather', x: 0, y: 0, at: Infinity }, team.bots, Infinity, 99);
  }
  const { colossus, siegeback, eclipse } = world.match!;
  for (const giant of [colossus, siegeback, eclipse]) giant.nextAt = Infinity;
  for (const unit of world.units) if (unit.def.kind === 'monster') world.dismiss(unit);
  const alive = (team: number) => world.heroes.filter((unit) => unit.team === team && unit.alive).length;
  for (let i = 0; i < seconds * TICK_RATE && alive(0) > 0 && alive(1) > 0; i++) step();
  const fallen = (team: number) =>
    world.heroes.filter((unit) => unit.team === team).reduce((sum, { hero }) => sum + hero!.deaths, 0);
  const health = (team: number) =>
    world.heroes
      .filter((unit) => unit.team === team)
      .reduce((sum, { alive, health, stats }) => sum + (alive ? health / stats.health : 0), 0) / 5;
  const dodged = (team: number) =>
    director.bots.filter(({ unit }) => unit.team === team).reduce((sum, bot) => sum + bot.dodged, 0);
  const damage = (team: number) =>
    world.heroes
      .filter((unit) => unit.team === team)
      .reduce((sum, { hero }) => sum + hero!.damage.champions, 0);
  const other = 1 - side;
  const crew = (team: number) => world.heroes.filter((unit) => unit.team === team).map(({ def }) => def.id);
  return {
    kills: fallen(other),
    deaths: fallen(side),
    left: health(side),
    theirs: health(other),
    dealt: damage(side),
    taken: damage(other),
    dodged: dodged(side),
    dodgedBy: dodged(other),
    crews: [crew(side), crew(other)],
  };
}

async function run(): Promise<void> {
  const { values } = parseArgs({
    options: {
      a: { type: 'string', default: 'veteran' },
      b: { type: 'string', default: 'adept' },
      tweak: { type: 'string', default: '{}' },
      count: { type: 'string', default: '200' },
      level: { type: 'string', default: '11' },
      seconds: { type: 'string', default: '35' },
      seed: { type: 'string', default: '1000' },
      workers: { type: 'string', default: String(availableParallelism()) },
      champions: { type: 'boolean', default: false },
    },
  });
  const plan: Plan = {
    a: values.a as Level,
    b: values.b as Level,
    tweak: JSON.parse(values.tweak),
    level: Number(values.level),
    seconds: Number(values.seconds),
  };
  const crew = Number(values.workers);
  const seeds = Array.from({ length: Number(values.count) }, (_, i) => Number(values.seed) + i);
  const results = await Promise.all(
    Array.from({ length: crew }, (_, i) => {
      const own = seeds.filter((_seed, at) => at % crew === i);
      return new Promise<Outcome[]>((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: { plan, seeds: own } });
        worker.on('message', resolve);
        worker.on('error', reject);
      });
    }),
  );
  const all = results.flat();
  const mean = (pick: (outcome: Outcome) => number) =>
    all.reduce((sum, one) => sum + pick(one), 0) / all.length;
  const ahead = mean(({ kills, deaths }) => kills - deaths);
  const spread = Math.sqrt(mean(({ kills, deaths }) => (kills - deaths - ahead) ** 2) / all.length);
  const won = ({ kills, deaths, left, theirs }: Outcome) =>
    kills > deaths || (kills === deaths && left > theirs);
  const wins = mean((outcome) => (won(outcome) ? 1 : 0));
  const ratio = mean(({ dealt, taken }) => (dealt - taken) / Math.max(1, dealt + taken));
  const blur = Math.sqrt(
    mean(({ dealt, taken }) => ((dealt - taken) / Math.max(1, dealt + taken) - ratio) ** 2) / all.length,
  );
  console.log(
    `${plan.a} ${values.tweak} against ${plan.b}: wins ${(wins * 100).toFixed(0)}% of ${all.length}, ` +
      `kills ${mean(({ kills }) => kills).toFixed(2)} : ${mean(({ deaths }) => deaths).toFixed(2)} (${ahead.toFixed(2)} ± ${spread.toFixed(2)}), ` +
      `damage ${mean(({ dealt }) => dealt).toFixed(0)} : ${mean(({ taken }) => taken).toFixed(0)} (${(ratio * 100).toFixed(1)}% ± ${(blur * 100).toFixed(1)}), ` +
      `health left ${mean(({ left }) => left).toFixed(2)} : ${mean(({ theirs }) => theirs).toFixed(2)}, ` +
      `dodged ${mean(({ dodged }) => dodged).toFixed(1)} : ${mean(({ dodgedBy }) => dodgedBy).toFixed(1)}`,
  );
  if (values.champions) console.log(rank(all, won));
}

if (isMainThread) await run();
else {
  const { plan, seeds } = workerData as { plan: Plan; seeds: number[] };
  parentPort!.postMessage(seeds.map((seed) => brawl(seed, plan)));
}

/** Share of fights won by the side of each champion, the strongest first. */
function rank(all: readonly Outcome[], won: (outcome: Outcome) => boolean): string {
  const table = new Map<string, { fights: number; wins: number }>();
  for (const outcome of all) {
    outcome.crews.forEach((names, i) => {
      for (const name of names) {
        const row = table.get(name) ?? { fights: 0, wins: 0 };
        row.fights++;
        if (won(outcome) === (i === 0)) row.wins++;
        table.set(name, row);
      }
    });
  }
  return [...table]
    .map(([name, { fights, wins }]) => ({ name, fights, share: wins / fights }))
    .sort((x, y) => y.share - x.share)
    .map(
      ({ name, fights, share }) => `${name.padEnd(10)} wins ${(share * 100).toFixed(0)}% of ${fights} fights`,
    )
    .join('\n');
}
