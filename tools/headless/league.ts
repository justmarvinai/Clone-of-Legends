/**
 * Many matches between bots, spread over all processor cores. Answers: does a better level win more often, is every
 * champion about equally strong, how long do matches take, and does anybody stand around?
 *   pnpm league --count 24                        adept against adept
 *   pnpm league --a veteran --b adept --count 24  who wins? Every lineup is played twice with sides swapped
 *   pnpm league --a veteran --tweak '{"macro":1}' --b veteran --minutes 20   what is a single skill worth?
 *   pnpm league --seed 100 --workers 2 --json /tmp/league.json
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import type { Level, Skill } from '../../src/bots/skill.ts';
import { playMatch, type Result, type Seat } from './play.ts';

interface Order {
  seed: number;
  /** Side of the first level. */
  side: 0 | 1;
}

interface Season {
  a: Level;
  b: Level;
  /** Skills of the first level that are changed. */
  tweak: Partial<Skill>;
  minutes: number;
}

function serve(): void {
  const { a, b, tweak, minutes } = workerData as Season;
  parentPort!.on('message', ({ seed, side }: Order) => {
    const levels: [Level, Level] = side === 0 ? [a, b] : [b, a];
    parentPort!.postMessage({
      side,
      result: playMatch({ seed, minutes, levels, tweaks: side === 0 ? [tweak, {}] : [{}, tweak] }),
    });
  });
}

async function run(): Promise<void> {
  const { values } = parseArgs({
    options: {
      a: { type: 'string', default: 'adept' },
      b: { type: 'string', default: 'adept' },
      tweak: { type: 'string', default: '{}' },
      count: { type: 'string', default: '24' },
      seed: { type: 'string', default: '1' },
      minutes: { type: 'string', default: '50' },
      workers: { type: 'string', default: String(availableParallelism()) },
      json: { type: 'string' },
    },
  });
  const season: Season = {
    a: values.a as Level,
    b: values.b as Level,
    tweak: JSON.parse(values.tweak),
    minutes: Number(values.minutes),
  };
  const count = Number(values.count);
  const even = season.a === season.b && Object.keys(season.tweak).length === 0;
  const orders = Array.from(
    { length: count },
    // Who has the better champions must not decide about levels, so both play both sides of a lineup.
    (_, i): Order => ({ seed: Number(values.seed) + (even ? i : i >> 1), side: (i % 2) as 0 | 1 }),
  );
  const played: { side: 0 | 1; result: Result }[] = [];
  await Promise.all(
    Array.from({ length: Math.min(count, Number(values.workers)) }, () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: season });
      return new Promise<void>((resolve, reject) => {
        const next = () => {
          const order = orders.shift();
          if (order) worker.postMessage(order);
          else void worker.terminate().then(() => resolve());
        };
        worker.on('message', (entry) => {
          played.push(entry);
          next();
        });
        worker.on('error', reject);
        next();
      });
    }),
  );
  report(season, played, values.json);
  if (played.some(({ result }) => result.problems.length > 0)) process.exit(1);
}

function report(season: Season, played: { side: 0 | 1; result: Result }[], file?: string): void {
  if (file) writeFileSync(file, JSON.stringify(played));
  console.log(summarise(season, played).join('\n'));
}

const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
/** Mean and how far it could be off by chance. */
function spread(list: readonly number[]): string {
  const middle = mean(list);
  const error = Math.sqrt(mean(list.map((x) => (x - middle) ** 2)) / Math.max(1, list.length - 1));
  return `${middle.toFixed(0)} ± ${error.toFixed(0)}`;
}
const share = (list: readonly boolean[]) =>
  `${((list.filter(Boolean).length / Math.max(1, list.length)) * 100).toFixed(0)}%`;

function summarise({ a, b, tweak }: Season, played: readonly { side: 0 | 1; result: Result }[]): string[] {
  const lines: string[] = [];
  const results = played.map(({ result }) => result);
  const seats = results.flatMap((result) => result.seats);
  const changed = JSON.stringify(tweak);
  if (a !== b || changed !== '{}') {
    const done = played.filter(({ result }) => result.winner >= 0);
    const wins = done.map(({ side, result }) => result.winner === side);
    const ahead = [10, 15, 20, 25, 30].map((minute) => {
      const leads = played
        .filter(({ result }) => result.leads.length >= minute / 5)
        .map(({ side, result }) => result.leads[minute / 5 - 1] * (side === 0 ? 1 : -1));
      return leads.length > 1 ? `${spread(leads)} at ${minute}:00` : '';
    });
    const kills = played.map(({ side, result }) => result.kills[side] - result.kills[1 - side]);
    lines.push(
      `${a} ${changed} beats ${b} in ${share(wins)} of ${done.length} matches`,
      `gold ahead: ${ahead.filter(Boolean).join(', ')}`,
      `kills ahead: ${spread(kills)}`,
    );
  }
  const lengths = results.map(({ minutes }) => minutes).sort((x, y) => x - y);
  lines.push(
    `length ${mean(lengths).toFixed(1)} min (${lengths[0].toFixed(1)} to ${lengths.at(-1)!.toFixed(1)}), dawn wins ${share(results.map(({ winner }) => winner === 0))}`,
    `kills ${mean(results.map(({ kills }) => kills[0] + kills[1])).toFixed(1)}, before 10:00 ${mean(results.map(({ early }) => early)).toFixed(1)}`,
    `giants per match: ${['siegebackDown', 'colossusDown', 'eclipseDown'].map((name) => `${name} ${mean(results.map(({ giants }) => giants[name] ?? 0)).toFixed(1)}`).join(', ')}`,
  );
  for (const level of new Set([a, b])) {
    const own = seats.filter((seat) => seat.level === level);
    const farmers = own.filter(({ role }) => role === 'high' || role === 'mid' || role === 'low');
    lines.push(
      `${level}: creep score at 10:00 ${mean(farmers.map(({ hitsAtTen }) => hitsAtTen)).toFixed(0)}, dodges ${mean(own.map(({ dodged }) => dodged)).toFixed(1)}, lanterns ${mean(own.map(({ lanterns }) => lanterns)).toFixed(1)}`,
    );
  }
  lines.push('', 'champion   matches  wins   K / D / A         gold  damage');
  for (const [champion, own] of group(seats, ({ champion }) => champion)) {
    const [kills, deaths, assists] = (['kills', 'deaths', 'assists'] as const).map((key) =>
      mean(own.map((seat) => seat[key])).toFixed(1),
    );
    const roles = [...group(own, ({ role }) => role)].map(
      ([role, list]) => `${role} ${share(list.map(({ won }) => won))} of ${list.length}`,
    );
    lines.push(
      `${champion.padEnd(10)} ${String(own.length).padStart(6)} ${share(own.map(({ won }) => won)).padStart(6)}  ${`${kills} / ${deaths} / ${assists}`.padEnd(16)} ${mean(
        own.map(({ gold }) => gold),
      )
        .toFixed(0)
        .padStart(5)}  ${mean(own.map(({ damage }) => damage))
        .toFixed(0)
        .padStart(6)}  ${roles.join(', ')}`,
    );
  }
  const lazy = [...seats].sort((x, y) => y.idle - x.idle).slice(0, 5);
  lines.push(
    '',
    `idle for more than 3 s: ${share(seats.map(({ idle }) => idle > 3))} of all bots at some point`,
  );
  for (const { idle, idleAt } of lazy) lines.push(`  ${idle.toFixed(1)} s, ${idleAt}`);
  for (const { seed, problems } of results)
    for (const problem of problems) lines.push(`PROBLEM seed ${seed}: ${problem}`);
  return lines;
}

function group(seats: readonly Seat[], key: (seat: Seat) => string): Map<string, Seat[]> {
  const out = new Map<string, Seat[]>();
  for (const seat of [...seats].sort((x, y) => key(x).localeCompare(key(y)))) {
    const list = out.get(key(seat)) ?? [];
    list.push(seat);
    out.set(key(seat), list);
  }
  return out;
}

if (isMainThread) await run();
else serve();
