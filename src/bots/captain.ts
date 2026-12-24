/** Once per second: what matters most for the team right now? Every option gets a score, the best one wins. */

import { TIER } from '../sim/core/mapdef.ts';
import { hypot } from '../sim/core/math.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import type { Bot } from './bot.ts';
import { alarm, defences, lastStand, meeting } from './defence.ts';
import { helper, swings } from './estimate.ts';
import { frontOf } from './front.ts';
import type { Objective, Team } from './team.ts';

/** From here on teams walk together. */
export const GROUP_FROM = 840;
/** A plan has to be this much better before everybody turns around. */
const INERTIA = 9;
const FINISH = 'end it';
/** Chance in the fight for a giant below which the plan is given up. */
const HOPELESS = 0.25;
/** Average distance to the base of the others from which on nobody turns around any more: closer than a recall is long. */
const NEARLY_THERE = 45;
const AT_THE_DOOR = 30;
/** Distance a group covers per second on its way, measured along the straight line. */
const PACE = 4.4;
/** Seconds it takes to break what is left once it is there. */
const BREAK_IN = 8;

export interface Option {
  name: string;
  objective: Objective;
  score: number;
  party: Bot[];
  /** Seconds for which nobody asks again. */
  hold: number;
}

export function command(world: World, team: Team): void {
  const { bots } = team;
  if (bots.length === 0) return;
  const { macro } = bots[0].skill;
  const alive = bots.filter(({ unit }) => unit.alive && !unit.cast?.ability.def.channel);
  const options: Option[] = [{ name: 'lanes', objective: { kind: 'none' }, score: 30, party: [], hold: 1 }];
  const add = (option: Option | null) => {
    if (option && option.score > 0 && option.party.length > 0) options.push(option);
  };
  for (const defence of defences(world, team, alive, macro)) add(defence);
  if (macro >= 2) add(alarm(world, team, alive));
  if (macro >= 1) add(lastStand(world, team, alive));
  for (const giant of giants(world, team, alive, macro)) add(giant);
  add(gather(world, team, alive, macro));
  add(push(world, team, alive, macro));
  for (const option of options) if (isSame(option.objective, team.objective)) option.score += INERTIA;
  options.sort((a, b) => b.score - a.score);
  team.options = options.map(({ name, score }) => ({ name, score }));
  const [best] = options;
  const finishing = best.name === FINISH;
  const urgent =
    (best.objective.kind === 'defend' && team.objective.kind !== 'defend') || (finishing && !team.finishing);
  if (world.time < team.keepUntil && !urgent && isStillGood(world, team)) return;
  if (best.objective.kind !== 'push') {
    team.sideBot = null;
    team.sideLane = -1;
  }
  team.set(best.objective, best.party, world.time + best.hold, best.score);
  team.finishing = finishing;
}

function isSame(a: Objective, b: Objective): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'push' && b.kind === 'push') return a.lane === b.lane;
  return !(a.kind === 'giant' && b.kind === 'giant') || a.unit === b.unit;
}

function isStillGood(world: World, team: Team): boolean {
  const { objective, party } = team;
  if (objective.kind === 'giant') {
    if (!world.unit(objective.unit)?.alive) return false;
    const there = [...party].filter(({ retreating, unit }) => unit.alive && !retreating);
    if (there.length === 0) return false;
    // Others were faster and stronger: nobody runs into them one after the other.
    const units = there.map(({ unit }) => unit);
    return meeting(world, team, units, objective.x, objective.y) > HOPELESS;
  }
  return objective.kind !== 'gather' || world.time < objective.at;
}

/** Who will not be back in so many seconds. The scoreboard tells it to everybody who looks. */
const stillDown = (world: World, team: Team, seconds: number) =>
  team.senses.rivals.filter(({ alive, respawnAt }) => !alive && respawnAt - world.time > seconds).length;

const fallen = (team: Team) => team.senses.rivals.filter(({ alive }) => !alive).length;

function giants(world: World, team: Team, alive: Bot[], macro: number): Option[] {
  const { match } = world;
  const options: Option[] = [];
  if (!match || (macro === 0 && world.time < 600)) return options;
  const down = fallen(team);
  const wished = team.requests.find(({ kind }) => kind === 'giant');
  const late = world.time > GROUP_FROM;
  const list = [
    { name: 'eclipse', unit: match.eclipse.unit, people: 4, value: 66, need: down >= 2 ? 0.42 : 0.6 },
    {
      name: 'colossus',
      unit: match.colossus.unit,
      people: late ? 3 : 2,
      value: 50 + match.teams[team.senses.team].sigils.length * 4,
      need: 0.48,
    },
    { name: 'siegeback', unit: match.siegeback.unit, people: 2, value: 43, need: 0.55 },
  ];
  for (const { name, unit, people, value, need } of list) {
    // Where they are is announced to everybody.
    if (!unit?.alive) continue;
    const wish = wished?.target === unit.id;
    const reach = late ? 95 : macro >= 2 ? 70 : 55;
    const near = alive.filter(
      (bot) =>
        bot.health > 0.5 && bot.distanceTo(unit) < reach && (late || isFreeToLeave(world, team, bot, unit)),
    );
    const party = team.closest(near, unit.x, unit.y, late || name === 'eclipse' ? 5 : 3);
    const players = team.humans.filter((human) => human.alive && isNear(human, unit, 30));
    const units = [...party.map((bot) => bot.unit), ...players];
    if (units.length < people || party.length === 0) continue;
    const level = units.reduce((sum, { level: own }) => sum + own, 0) / units.length;
    if (level < unit.level * 0.7) continue;
    const contested = team.senses.championsNear(unit.x, unit.y, 25).length > 0;
    const chance = meeting(world, team, units, unit.x, unit.y, contested ? [helper(swings(unit) * 0.8)] : []);
    if (chance < need - (wish ? 0.15 : 0)) continue;
    const way = party.reduce((sum, bot) => sum + bot.distanceTo(unit), 0) / Math.max(1, party.length);
    // On the way out of the other hands: when the enemies are already hitting it, there is no time to lose.
    const stolen = contested && unit.memory.awake ? 8 : 0;
    const score = value + (chance - 0.5) * 22 + down * 4 - way * 0.12 + stolen + (wish ? 14 : 0);
    const objective: Objective = { kind: 'giant', unit: unit.id, x: unit.x, y: unit.y };
    options.push({ name, objective, score, party, hold: 30 });
  }
  return options;
}

/** While everybody still farms, only neighbours help the hunter, and only when their wave is far from home. */
function isFreeToLeave(world: World, team: Team, bot: Bot, unit: Unit): boolean {
  if (bot.lane < 0) return true;
  if (bot.distanceTo(unit) > 38) return false;
  const { enemy, enemyCount, home } = frontOf(world, team, bot.lane);
  return enemyCount === 0 || enemy > home + 14;
}

const isNear = (unit: Unit, { x, y }: Unit, range: number) => hypot(unit.x - x, unit.y - y) < range;

/** Better players are there before the giant is. */
function gather(world: World, team: Team, alive: Bot[], macro: number): Option | null {
  const { match, map } = world;
  if (!match || macro < 2) return null;
  const { eclipse, colossus, rules } = match;
  const spare = macro === 3 ? 6 : 5;
  let next: { at: number; hollow: number; value: number } | null = null;
  if (eclipse.announced && !eclipse.unit) next = { at: eclipse.nextAt, hollow: eclipse.hollow, value: 52 };
  else if (!colossus.unit && world.time > rules.colossus.first && world.time > GROUP_FROM) {
    // Nobody knows on which side it will begin: the middle is close to both.
    next = { at: colossus.nextAt, hollow: -1, value: 45 };
  }
  const left = next ? next.at - world.time : 0;
  if (!next || left > 45 || left <= 0) return null;
  const spot = next.hollow < 0 ? { x: 0, y: 0 } : map.match!.hollows[next.hollow];
  const near = team.closest(
    alive.filter((bot) => bot.health > 0.55 && bot.distanceTo(spot) < 95),
    spot.x,
    spot.y,
    4,
  );
  if (near.length < 3) return null;
  // Everybody leaves when it is time for them, and not before.
  const party = near.filter((bot) => left < (bot.distanceTo(spot) * 1.2) / bot.unit.stats.moveSpeed + spare);
  const own = map.match!.hearths[team.senses.team];
  const side = Math.sign(own.x) * 9;
  const objective: Objective = { kind: 'gather', x: spot.x + side, y: spot.y * 0.85, at: next.at };
  return { name: 'gather', objective, score: next.value, party, hold: 4 };
}

function push(world: World, team: Team, alive: Bot[], macro: number): Option | null {
  const down = fallen(team);
  // Nobody is left to answer: then even the hurt ones can finish the job.
  const enough = macro >= 2 ? [0.5, 0.5, 0.4, 0.25, 0.12, 0.08][down] : 0.5;
  const ready = alive.filter((bot) => (down >= 3 || !bot.retreating) && bot.health > enough);
  const together = GROUP_FROM + (macro === 0 ? 180 : 0);
  const wish = team.requests.find(({ kind }) => kind === 'push');
  const open = openLane(world, team);
  // The way into the base is open and hardly anybody is home: now or never.
  if (open >= 0) {
    const way = wayTo(team, open, ready);
    // Those at the other end of the map count like the fallen, once the own people are so close that no recall helps.
    const gone =
      (macro >= 3 ? stillDown(world, team, way / PACE + BREAK_IN) : down) +
      (macro >= 2 && way < NEARLY_THERE ? awayFrom(world, team, open) : 0);
    if (gone >= 2 && ready.length > 5 - gone) {
      const objective: Objective = { kind: 'push', lane: open };
      const score = 78 + gone * 4 + (way < AT_THE_DOOR ? 14 : 0);
      return { name: FINISH, objective, score, party: ready, hold: 15 };
    }
  }
  if (world.time < together && down < 2 && !wish) return null;
  if (ready.length + team.humans.length < 3) return null;
  const lane = wish?.lane ?? pickLane(world, team);
  pickSide(world, team, lane, ready);
  const party = ready.filter((bot) => bot !== team.sideBot);
  const { eclipseUntil } = world.match!.teams[team.senses.team];
  const strong = eclipseUntil > world.time ? 10 : 0;
  const score = 40 + down * 5 + strong + (open === lane ? 6 : 0) + (wish ? 14 : 0);
  return { name: `push ${lane}`, objective: { kind: 'push', lane }, score, party, hold: 12 };
}

/** How far a group still has to walk to the base of the others, on average. */
function wayTo(team: Team, lane: number, party: readonly Bot[]): number {
  const line = team.lanes[lane];
  const base = line.point(line.length);
  return party.reduce((sum, bot) => sum + bot.distanceTo(base), 0) / Math.max(1, party.length);
}

/** Enemy champions who have just been seen too far away to answer in this lane. */
function awayFrom(world: World, team: Team, lane: number): number {
  const line = team.lanes[lane];
  const { x, y } = line.point(line.length * 0.65);
  let count = 0;
  for (const { id, alive } of team.senses.rivals) {
    const memory = team.senses.memory.get(id);
    if (!alive || !memory || world.time - memory.at > 5) continue;
    if (hypot(memory.x - x, memory.y - y) > 70) count++;
  }
  return count;
}

const standing = (world: World, team: Team, lane: number) =>
  world.match!.structures.filter(
    (unit) => unit.team !== team.senses.team && unit.alive && unit.spawn.lane === lane,
  );

/** A lane whose Gate has fallen, -1 without one. The one with a dark Beacon first, then the closest to the bots. */
function openLane(world: World, team: Team): number {
  let best = -1;
  let bestScore = Infinity;
  team.lanes.forEach((line, lane) => {
    const left = standing(world, team, lane);
    if (left.some(({ spawn }) => (spawn.tier ?? 0) < TIER.beacon)) return;
    const spot = line.point(line.length * 0.8);
    const way = team.bots.reduce((sum, bot) => sum + bot.distanceTo(spot), 0) / team.bots.length;
    const score = left.length * 40 + way;
    if (score >= bestScore) return;
    bestScore = score;
    best = lane;
  });
  return best;
}

/** The lane with the least left to break, and where the own wave is furthest. */
function pickLane(world: World, team: Team): number {
  const { objective, senses } = team;
  let best = 1;
  let bestScore = Infinity;
  team.lanes.forEach((line, lane) => {
    let wave = 0;
    for (const { def, memory, x, y } of senses.allies) {
      if (def.kind === 'minion' && memory.lane === lane) wave = Math.max(wave, line.project(x, y).s);
    }
    const kept = objective.kind === 'push' && objective.lane === lane ? 25 : 0;
    const score = standing(world, team, lane).length * 40 - wave * 0.25 - kept;
    if (score >= bestScore) return;
    bestScore = score;
    best = lane;
  });
  return best;
}

/** One of them keeps the most threatened other lane clear. */
function pickSide(world: World, team: Team, group: number, ready: readonly Bot[]): void {
  let deepest = Infinity;
  team.sideLane = -1;
  team.lanes.forEach((line, lane) => {
    if (lane === group) return;
    for (const { def, x, y } of team.senses.enemies) {
      if (def.kind !== 'minion') continue;
      const { s, gap } = line.project(x, y);
      if (gap >= 12 || s >= line.length * 0.45 || s >= deepest) continue;
      deepest = s;
      team.sideLane = lane;
    }
  });
  if (team.sideLane < 0 || ready.length < 4 || world.time < GROUP_FROM) {
    team.sideBot = null;
    team.sideLane = -1;
    return;
  }
  const spot = team.lanes[team.sideLane].point(deepest);
  // Those who hold out alone go alone.
  const cost = (bot: Bot) => {
    const { kind } = bot.profile;
    const alone = kind === 'fighter' ? -25 : kind === 'enchanter' ? 40 : kind === 'marksman' ? 10 : 0;
    return bot.distanceTo(spot) + alone;
  };
  team.sideBot = ready.filter(({ retreating }) => !retreating).sort((a, b) => cost(a) - cost(b))[0] ?? null;
}
