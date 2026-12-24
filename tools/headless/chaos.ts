/**
 * Ten champions with random Talismans, Oaths and items do random things on the big map, at full speed.
 * Finds crashes and broken states that only happen when many effects meet.
 *   pnpm chaos --minutes 10 --seed 1
 */
import { parseArgs } from 'node:util';
import { content } from '../../src/content/index.ts';
import { SLOTS, TICK_RATE } from '../../src/sim/core/constants.ts';
import { ROLES } from '../../src/sim/core/hero.ts';
import { Rng } from '../../src/sim/core/rng.ts';
import type { Unit } from '../../src/sim/core/unit.ts';
import { World } from '../../src/sim/core/world.ts';
import { randomCommand } from './monkey.ts';

const { values } = parseArgs({
  options: { minutes: { type: 'string', default: '10' }, seed: { type: 'string', default: '1' } },
});
const seed = Number(values.seed);
const input = new Rng(seed + 5000);
const world = new World(content, { seed, map: 'meridian' });
const match = world.match!;
const champions = content.units.filter(({ kind }) => kind === 'champion');
const goods = content.items.filter(({ cost }) => cost > 0);
const pick = <T>(list: readonly T[]): T => list[input.int(list.length)];

/** Different ones, in random order. */
function some<T>(list: readonly T[], count: number): T[] {
  const rest = [...list];
  return Array.from({ length: count }, () => rest.splice(input.int(rest.length), 1)[0]);
}

for (const team of [0, 1] as const) {
  for (const role of ROLES) {
    const talismans = some(content.talismans, 2).map(({ id }) => id.replace('talisman.', ''));
    const major = some(
      content.oaths.filter(({ rank }) => rank === 'major'),
      1,
    );
    const minor = some(
      content.oaths.filter(({ rank }) => rank === 'minor'),
      2,
    );
    const unit = world.join(pick(champions).id, team, role, {
      talismans,
      oaths: [...major, ...minor].map(({ id }) => id),
    });
    world.setLevel(unit, 1 + input.int(16));
  }
}

const problems = new Map<string, number>();
const used = new Set<string>();
const report = (text: string) => {
  if (!problems.has(text)) problems.set(text, world.time);
};

/** Goes home for a moment, sells and buys, and comes back where the others are. */
function shop(unit: Unit): void {
  const hero = unit.hero!;
  const home = world.map.match!.hearths[unit.team as 0 | 1];
  Object.assign(unit, { x: home.x, y: home.y, motion: null });
  unit.path.length = 0;
  hero.gold += 4000;
  if (input.next() < 0.6) world.issue(unit.id, { type: 'sell', index: input.int(6) });
  for (let i = 0; i < 4; i++) world.issue(unit.id, { type: 'buy', item: pick(goods).id });
  if (input.next() < 0.2) world.issue(unit.id, { type: 'undo' });
  world.issue(unit.id, { type: 'swap', from: input.int(6), to: input.int(6) });
  for (const slot of ['Q', 'W', 'E', 'R'] as const) world.issue(unit.id, { type: 'skill', slot });
  world.later(0.1, () => {
    if (!unit.alive) return;
    const spot = { x: 0, y: 0 };
    const [x, y] = pick([
      [0, 0],
      [5, 37],
      [-5, -37],
      [-34, 60],
      [60, 0],
    ]);
    world.grid.nearestWalkable(x + input.range(-6, 6), y + input.range(-6, 6), 0.8, spot);
    Object.assign(unit, spot);
  });
}

function act(unit: Unit): void {
  const roll = input.next();
  const { x, y } = unit;
  const near = { x: x + input.range(-8, 8), y: y + input.range(-8, 8) };
  if (roll < 0.45) world.issue(unit.id, randomCommand(world, unit, input));
  else if (roll < 0.9) {
    const target = pick(world.units);
    const close = Math.hypot(target.x - x, target.y - y) < 12;
    world.issue(unit.id, {
      type: 'cast',
      slot: pick(SLOTS),
      ...(close ? { x: target.x, y: target.y, target: target.id } : near),
    });
  } else if (roll < 0.93) world.issue(unit.id, { type: 'taunt' });
  else if (roll < 0.96) world.issue(unit.id, { type: 'ping', ping: 'help', ...near });
  else {
    const choice = match.teams[unit.team as 0 | 1].choice;
    if (choice) world.issue(unit.id, { type: 'choose', sigil: pick(choice.options) });
  }
}

function check(): void {
  for (const unit of world.units) {
    const { id } = unit.def;
    const { x, y, health, mana, stats, hero } = unit;
    if (!Number.isFinite(x + y + health + mana + unit.facing)) report(`${id}: not a number`);
    if (Object.values(stats).some((value) => !Number.isFinite(value))) report(`${id}: broken stats`);
    if (health > stats.health + 0.01) report(`${id}: more health than possible`);
    if (mana < -0.01 || mana > stats.mana + 0.01) report(`${id}: mana out of bounds`);
    if (hero && hero.gold < 0) report(`${id}: owes gold`);
    if (unit.effects.length > 60) report(`${id}: ${unit.effects.length} effects`);
    for (const item of hero?.items ?? []) if (item) used.add(item.def.id);
    if (!unit.alive || unit.motion || unit.def.kind === 'structure' || unit.def.kind === 'ward') continue;
    if (!world.grid.walkable(x, y, unit.def.radius * 0.7))
      report(`${id}: inside a wall at ${x.toFixed(1)}, ${y.toFixed(1)}`);
  }
  if (world.units.length > 400) report(`${world.units.length} units`);
  if (world.zones.length > 200) report(`${world.zones.length} zones`);
}

const ticks = Number(values.minutes) * 60 * TICK_RATE;
for (let i = 0; i < ticks && match.winner < 0; i++) {
  for (const unit of world.heroes) {
    if ((i + unit.id * 7) % 1500 === 0) shop(unit);
    else if ((i + unit.id) % 12 === 0) act(unit);
  }
  world.events.length = 0;
  world.step();
  if (i % 10 === 0) check();
}
const falls = world.heroes.reduce((sum, { hero }) => sum + hero!.deaths, 0);
console.log(
  `seed ${seed}: ${(world.time / 60).toFixed(1)} minutes, ${falls} falls, ${used.size} of ${goods.length} items carried, ${world.units.length} units`,
);
for (const [problem, time] of problems) console.log(`PROBLEM at ${time.toFixed(1)} s: ${problem}`);
if (problems.size > 0) process.exit(1);
