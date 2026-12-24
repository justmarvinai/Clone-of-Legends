import type { Bot } from '../../src/bots/bot.ts';
import { Director } from '../../src/bots/director.ts';
import { fillTeams } from '../../src/bots/lineup.ts';
import type { Level, Skill } from '../../src/bots/skill.ts';
import { content } from '../../src/content/index.ts';
import { TICK_RATE } from '../../src/sim/core/constants.ts';
import type { SimEvent } from '../../src/sim/core/events.ts';
import type { Unit } from '../../src/sim/core/unit.ts';
import { World } from '../../src/sim/core/world.ts';

export interface Seat {
  champion: string;
  role: string;
  team: number;
  won: boolean;
  level: Level;
  temper: string;
  /** Creep score after ten minutes. */
  hitsAtTen: number;
  kills: number;
  deaths: number;
  assists: number;
  gold: number;
  damage: number;
  dodged: number;
  lanterns: number;
  /** Longest time without doing anything, and what it was meant to do then. */
  idle: number;
  idleAt: string;
}

export interface Result {
  seed: number;
  winner: number;
  minutes: number;
  kills: [number, number];
  /** Gold that dawn has earned more than dusk, every five minutes. */
  leads: number[];
  /** Kills of both sides in the first ten minutes. */
  early: number;
  giants: Record<string, number>;
  seats: Seat[];
  problems: string[];
  summary: string;
  table: string[];
}

export interface Setup {
  seed: number;
  minutes: number;
  levels?: readonly [Level, Level];
  tweaks?: readonly [Partial<Skill>, Partial<Skill>];
  log?: boolean;
}

const clock = (time: number) =>
  `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(Math.floor(time % 60)).padStart(2, '0')}`;

/** Runs one match between ten bots to its end. */
export function playMatch({ seed, minutes, levels, tweaks, log = false }: Setup): Result {
  const world = new World(content, { seed, map: 'meridian' });
  fillTeams(world, seed);
  const director = new Director(world, seed, { levels, tweaks });
  const problems = new Set<string>();
  const watch = new Idle(log);
  const lost = new Lost();
  const giants: Record<string, number> = {};
  const hits = new Map<number, number>();
  const match = world.match!;
  const ticks = minutes * 60 * TICK_RATE;
  const started = performance.now();
  let slowest = 0;
  let early = 0;
  const leads: number[] = [];
  while (world.tick < ticks && match.winner < 0) {
    world.events.length = 0;
    const before = performance.now();
    director.update(world);
    world.step();
    director.listen(world);
    if (world.tick > 600) slowest = Math.max(slowest, performance.now() - before);
    for (const event of world.events) {
      if (log) report(world, event);
      if (event.type === 'news' && event.news.endsWith('Down'))
        giants[event.news] = (giants[event.news] ?? 0) + 1;
    }
    if (world.tick % 30 === 0) check(world, problems);
    if (world.tick === 600 * TICK_RATE) {
      for (const { id, hero } of world.heroes) hits.set(id, hero!.lastHits);
      early = match.teams[0].kills + match.teams[1].kills;
    }
    if (world.tick % (300 * TICK_RATE) === 0) leads.push(goldLead(world));
    for (const bot of director.bots) {
      watch.look(world, bot);
      lost.look(world, bot, problems);
    }
  }
  if (match.winner < 0 && minutes > 40) problems.add(`no winner after ${minutes} minutes`);
  const kills: [number, number] = [match.teams[0].kills, match.teams[1].kills];
  const seats = director.bots.map(({ unit, hero, skill, temper, dodged }): Seat => {
    const worst = watch.worst.get(unit.id);
    return {
      champion: unit.def.id,
      role: hero.role,
      team: unit.team,
      won: unit.team === match.winner,
      level: skill.level,
      temper: temper.name,
      hitsAtTen: hits.get(unit.id) ?? 0,
      kills: hero.kills,
      deaths: hero.deaths,
      assists: hero.assists,
      gold: hero.earned,
      damage: hero.damage.champions,
      dodged,
      lanterns: hero.lanternsPlaced,
      idle: worst?.seconds ?? 0,
      idleAt: worst?.at ?? '',
    };
  });
  const speed = (world.time * 1000) / (performance.now() - started);
  const towers = match.teams.map((team) => team.towers).join('-');
  const summary = `seed ${seed}: ${['dawn', 'dusk'][match.winner] ?? 'nobody'} wins at ${clock(world.time)}, kills ${kills.join('-')}, towers ${towers}, ${speed.toFixed(0)}x real time, slowest tick ${slowest.toFixed(1)} ms`;
  return {
    seed,
    winner: match.winner,
    minutes: world.time / 60,
    kills,
    leads,
    early,
    giants,
    seats,
    problems: [...problems],
    summary,
    table: director.bots.map((bot) =>
      row(bot, seats.find(({ role, team }) => role === bot.hero.role && team === bot.unit.team)!),
    ),
  };
}

const goldLead = (world: World) =>
  world.heroes.reduce((sum, { team, hero }) => sum + (team === 0 ? hero!.earned : -hero!.earned), 0);

function row({ unit, hero }: Bot, seat: Seat): string {
  const { role, kills, deaths, assists, lastHits, camps, earned, items, damage } = hero;
  const bag = items.map((item) => item?.def.id ?? '-').join(' ');
  return `${unit.team} ${role.padEnd(8)}${unit.def.id.padEnd(9)} L${String(unit.level).padStart(2)} ${`${kills}/${deaths}/${assists}`.padEnd(9)} cs ${String(lastHits).padStart(3)} (${seat.hitsAtTen} at 10) camps ${String(camps).padStart(2)} gold ${earned.toFixed(0).padStart(5)} dmg ${damage.champions.toFixed(0).padStart(5)}/${damage.structures.toFixed(0).padStart(5)} dodged ${String(seat.dodged).padStart(2)} lanterns ${seat.lanterns} ${seat.temper} ${bag}`;
}

/** Seconds in which a walk of more than a few steps has to lead somewhere. */
const LOST = 10;

/** Finds bots that want to be elsewhere, walk and walk, and never get away from the spot. In a lane duel that is normal. */
class Lost {
  private readonly from = new Map<number, { x: number; y: number; time: number }>();

  look(world: World, { unit, doing, job }: Bot, problems: Set<string>): void {
    const start = this.from.get(unit.id);
    const away = Math.hypot(unit.goalX - unit.x, unit.goalY - unit.y) > 6;
    const wants =
      unit.alive && unit.walking && away && job.kind !== 'lane' && world.time - unit.lastFoughtAt > 2;
    if (!wants || !start || Math.hypot(unit.x - start.x, unit.y - start.y) > 3) {
      this.from.set(unit.id, { x: unit.x, y: unit.y, time: world.time });
      return;
    }
    if (world.time - start.time < LOST) return;
    const spot = `${unit.x.toFixed(0)},${unit.y.toFixed(0)}`;
    problems.add(
      `${name(unit)} walks and gets nowhere at ${spot}, ${doing}/${job.kind}, ${clock(world.time)}`,
    );
    start.time = world.time;
  }
}

/** Finds bots that stand around. */
class Idle {
  readonly worst = new Map<number, { seconds: number; at: string }>();
  private readonly ticks = new Map<number, number>();
  private readonly log: boolean;

  constructor(log: boolean) {
    this.log = log;
  }

  look(world: World, { unit, doing, job }: Bot): void {
    const busy = unit.moving || unit.attackHitsAt > 0 || unit.cast || !unit.alive;
    const excused = doing === 'rest' || doing === 'gather' || world.time < 45;
    if (busy || excused || world.time - unit.lastFoughtAt < 2) {
      this.ticks.set(unit.id, 0);
      return;
    }
    const ticks = (this.ticks.get(unit.id) ?? 0) + 1;
    this.ticks.set(unit.id, ticks);
    const seconds = ticks / TICK_RATE;
    if (seconds > (this.worst.get(unit.id)?.seconds ?? 0)) {
      const at = `${clock(world.time)} ${name(unit)} ${doing}/${job.kind} at ${unit.x.toFixed(0)},${unit.y.toFixed(0)}`;
      this.worst.set(unit.id, { seconds, at });
      if (this.log && ticks === 8 * TICK_RATE) console.log(`idle: ${at}`);
    }
  }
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

const name = (unit: Unit | undefined) =>
  unit ? `${['dawn', 'dusk', 'wild'][unit.team]} ${unit.hero?.role ?? ''} ${unit.def.id}` : 'somebody';

function report(world: World, event: SimEvent): void {
  const time = clock(world.time);
  switch (event.type) {
    case 'takedown':
      console.log(
        `${time} ${name(world.unit(event.killer))} takes down ${name(world.unit(event.victim))} (${event.helpers.length} helpers, ${event.gold} gold)`,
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
