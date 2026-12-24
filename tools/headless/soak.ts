/**
 * Plays random input in the lane section at full speed and reports tick times and broken states.
 *   pnpm soak --minutes 10 --seed 1 --crowd 0
 * `--map yard --champion brannoch` runs another map or champion.
 * `--crowd` adds that many wandering units, to measure the load of a full match.
 */
import { parseArgs } from 'node:util';
import { content } from '../../src/content/index.ts';
import { TICK_RATE } from '../../src/sim/core/constants.ts';
import { Rng } from '../../src/sim/core/rng.ts';
import type { Unit } from '../../src/sim/core/unit.ts';
import { World } from '../../src/sim/core/world.ts';
import { randomCommand } from './monkey.ts';

const { values } = parseArgs({
  options: {
    minutes: { type: 'string', default: '10' },
    seed: { type: 'string', default: '1' },
    map: { type: 'string', default: 'sundial' },
    champion: { type: 'string', default: 'juno' },
    crowd: { type: 'string', default: '0' },
    budget: { type: 'string', default: '4' },
  },
});
const seed = Number(values.seed);
const ticks = Math.round(Number(values.minutes) * 60 * TICK_RATE);

const world = new World(content, { seed, map: values.map });
const player = world.spawn({ def: values.champion, team: 0, ...world.map.start });
world.setLevel(player, 11);
world.training.noCooldowns = true;
world.training.freeMana = true;
const input = new Rng(seed + 1000);

const crowd: Unit[] = [];
for (let i = 0; i < Number(values.crowd); i++) {
  const spot = { x: 0, y: 0 };
  world.grid.nearestWalkable(input.range(-45, 45), input.range(-30, 30), 0.8, spot);
  crowd.push(world.spawn({ def: i % 4 < 2 ? 'juno' : 'brannoch', team: i % 2 === 0 ? 0 : 1, ...spot }));
}

const costs = new Float64Array(ticks);
const problems = new Set<string>();
for (let i = 0; i < ticks; i++) {
  if (i % 10 === 0) world.issue(player.id, randomCommand(world, player, input));
  for (const unit of crowd) {
    if ((i + unit.id) % 45 === 0) world.issue(unit.id, randomCommand(world, unit, input));
  }
  world.events.length = 0;
  const started = performance.now();
  world.step();
  costs[i] = performance.now() - started;
  for (const unit of world.units) {
    if (!Number.isFinite(unit.x + unit.y + unit.health + unit.facing))
      problems.add(`${unit.def.id}: not a number`);
    // Structures block the ground they stand on.
    if (unit.def.kind === 'structure') continue;
    if (unit.alive && !unit.motion && !world.grid.walkable(unit.x, unit.y, unit.def.radius * 0.9)) {
      problems.add(`${unit.def.id}: inside a wall at ${unit.x.toFixed(1)}, ${unit.y.toFixed(1)}`);
    }
  }
}

const sorted = costs.slice(60).sort();
const at = (share: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
const total = sorted.reduce((sum, cost) => sum + cost, 0);
console.log(`seed ${seed}, ${ticks} ticks, ${world.units.length} units, hash ${world.hash().toString(16)}`);
console.log(
  `tick ms: average ${(total / sorted.length).toFixed(3)}, p99 ${at(0.99).toFixed(3)}, max ${at(1).toFixed(3)}`,
);
for (const problem of problems) console.log(`PROBLEM ${problem}`);
if (problems.size > 0 || at(0.99) > Number(values.budget)) process.exit(1);
