import { Director } from '../../src/bots/director.ts';
import { fillTeam } from '../../src/bots/lineup.ts';
import { content } from '../../src/content/index.ts';
import { TICK_RATE } from '../../src/sim/core/constants.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import { World } from '../../src/sim/core/world.ts';

export interface Result {
  seed: number;
  winner: number;
  minutes: number;
  kills: [number, number];
  problems: string[];
  summary: string;
  table: string[];
}

const clock = (time: number) =>
  `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(Math.floor(time % 60)).padStart(2, '0')}`;

/** Runs one match between ten bots to its end. */
export function playMatch(seed: number, minutes: number, log = false): Result {
  const world = new World(content, { seed, map: 'meridian' });
  fillTeam(world, 0);
  fillTeam(world, 1);
  const director = new Director(world, seed);
  const problems = new Set<string>();
  const idle = new Map<number, number>();
  const match = world.match!;
  const ticks = minutes * 60 * TICK_RATE;
  const started = performance.now();
  let slowest = 0;
  while (world.tick < ticks && match.winner < 0) {
    world.events.length = 0;
    const before = performance.now();
    director.update(world);
    world.step();
    if (world.tick > 600) slowest = Math.max(slowest, performance.now() - before);
    if (log) for (const event of world.events) report(world, event);
    if (world.tick % 30 === 0) check(world, problems);
    for (const { unit, doing } of director.bots) {
      const busy = unit.moving || unit.attackHitsAt > 0 || unit.cast || !unit.alive || doing === 'rest';
      const acted = busy || world.time - unit.lastFoughtAt < 2;
      idle.set(unit.id, acted ? 0 : (idle.get(unit.id) ?? 0) + 1);
      if (log && idle.get(unit.id) === 20 * TICK_RATE) {
        console.log(
          `${clock(world.time)} idle: ${name(world, unit.id)} ${doing} at ${unit.x.toFixed(0)},${unit.y.toFixed(0)}`,
        );
      }
    }
  }
  if (match.winner < 0) problems.add(`no winner after ${minutes} minutes`);
  const kills: [number, number] = [match.teams[0].kills, match.teams[1].kills];
  const table = world.heroes.map((unit) => {
    const { role, kills: k, deaths, assists, lastHits, camps, earned, items, damage } = unit.hero!;
    const bag = items.map((item) => item?.def.id ?? '-').join(' ');
    return `${unit.team} ${role.padEnd(8)}${unit.def.id.padEnd(9)} L${String(unit.level).padStart(2)} ${k}/${deaths}/${assists} cs ${lastHits} camps ${camps} gold ${earned.toFixed(0)} dmg ${damage.champions.toFixed(0)}/${damage.structures.toFixed(0)} ${bag}`;
  });
  const speed = (world.time * 1000) / (performance.now() - started);
  const towers = match.teams.map((team) => team.towers).join('-');
  const summary = `seed ${seed}: ${['dawn', 'dusk'][match.winner] ?? 'nobody'} wins at ${clock(world.time)}, kills ${kills.join('-')}, towers ${towers}, ${speed.toFixed(0)}x real time, slowest tick ${slowest.toFixed(1)} ms`;
  return {
    seed,
    winner: match.winner,
    minutes: world.time / 60,
    kills,
    problems: [...problems],
    summary,
    table,
  };
}

function check(world: World, problems: Set<string>): void {
  for (const unit of world.units) {
    const { id } = unit.def;
    if (!Number.isFinite(unit.x + unit.y + unit.health + unit.mana + unit.facing))
      problems.add(`${id}: not a number`);
    if (!unit.alive || unit.motion || unit.def.kind === 'structure' || unit.def.kind === 'ward') continue;
    if (!world.grid.walkable(unit.x, unit.y, unit.def.radius * 0.7)) {
      problems.add(`${id}: inside a wall at ${unit.x.toFixed(1)}, ${unit.y.toFixed(1)}`);
    }
  }
}

function name(world: World, id: number): string {
  const unit = world.unit(id);
  return unit ? `${['dawn', 'dusk', 'wild'][unit.team]} ${unit.hero?.role ?? unit.def.id}` : String(id);
}

function report(world: World, event: SimEvent): void {
  const time = clock(world.time);
  switch (event.type) {
    case 'takedown':
      console.log(
        `${time} ${name(world, event.killer)} takes down ${name(world, event.victim)} (${event.helpers.length} helpers, ${event.gold} gold)`,
      );
      return;
    case 'fallen':
      console.log(`${time} ${event.def} falls, lane ${event.lane}`);
      return;
    case 'news':
      console.log(`${time} ${event.news} ${['dawn', 'dusk', ''][event.team]} ${event.detail ?? ''}`);
      return;
    case 'relit':
      console.log(`${time} beacon of ${event.team} burns again`);
      return;
  }
}
