/** Life in a lane: stand behind the own wave, take last hits, trade blows, push, stay close to the partner. */
import { hypot } from '../sim/core/math.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { attackInterval } from '../sim/systems/combat.ts';
import type { Bot } from './bot.ts';
import { GROUP_FROM } from './captain.ts';
import { attackDamage } from './estimate.ts';
import { closestTo, type Fight, helpFriends } from './fight.ts';
import { type Front, frontOf } from './front.ts';
import { swingTime } from './hands.ts';
import type { LaneLine } from './lanes.ts';
import { canStandAt, nextBuilding, towerOver } from './siege.ts';

/** Distance to an enemy minion at which it is somebody's business. */
const WORK_RANGE = 11;
/** Minions hit in turns: only this share of the expected harm is certain. A blow too early is a blow lost. */
const SURE = 0.5;

/** Damage per second that own minions and towers are doing to each enemy minion. */
function pressure(bot: Bot): Map<number, number> {
  const out = new Map<number, number>();
  for (const ally of bot.team.senses.allies) {
    if (!ally.target || (ally.def.kind !== 'minion' && ally.def.kind !== 'structure')) continue;
    const { attack, attackSpeed } = ally.stats;
    // A tower shot takes a share of the health instead, see `towerShare`. That is roughly this much.
    const harm = ally.def.kind === 'structure' ? attack * 1.2 : attack * attackSpeed;
    out.set(ally.target, (out.get(ally.target) ?? 0) + harm);
  }
  return out;
}

interface Work {
  target: Unit;
  /** Strike now, or stand ready because it will be time soon. */
  now: boolean;
  harm: number;
  loss: number;
}

/** A player of the own side stands close enough to take this one. */
const isForPlayer = ({ team }: Bot, foe: Unit) =>
  team.humans.some(
    ({ alive, stats, x, y }) => alive && hypot(x - foe.x, y - foe.y) < Math.max(4, stats.range + 2.5),
  );

/** Looks random, but stays the same for one minion. From 0 to 1. */
const luck = (id: number, salt: number) => ((id * salt) % 101) / 101;

/** The minion that falls to one more attack, or the one that soon will. */
function pickMinion(
  world: World,
  bot: Bot,
  foes: readonly Unit[],
  push: boolean,
  fill: boolean,
): Work | null {
  const { unit, skill } = bot;
  const incoming = pressure(bot);
  const ready = Math.max(0, unit.attackReadyAt - world.time);
  const pause = attackInterval(unit);
  const late = world.time > GROUP_FROM;
  let best: Work | null = null;
  let bestScore = Infinity;
  for (const foe of foes) {
    if (foe.def.kind !== 'minion') continue;
    const gap = bot.distanceTo(foe);
    if (gap > WORK_RANGE) continue;
    const harm = attackDamage(unit, foe);
    const reach = unit.stats.range + unit.def.radius + foe.def.radius;
    const walk = Math.max(0, gap - reach) / unit.stats.moveSpeed;
    const delay = swingTime(bot, foe) + 0.04 + Math.max(walk, ready);
    const loss = incoming.get(foe.id) ?? 0;
    const left = foe.health - loss * delay * SURE;
    // Nobody gets all of them, and beginners strike too early. Decided per minion, not per look.
    // What a player nearby could still get belongs to the player.
    const taken = isForPlayer(bot, foe);
    if (taken && foe.health < harm * 1.8) continue;
    const wanted = luck(foe.id, 7919) <= skill.lastHits && !taken;
    const guess = harm * (1 + (1 - skill.timing) * (luck(foe.id, 104_729) - 0.35) * 0.7);
    const worth = foe.def.worth?.gold ?? 0;
    const offer = (now: boolean, score: number) => {
      if (score >= bestScore) return;
      bestScore = score;
      best = { target: foe, now, harm: guess, loss };
    };
    if (wanted && left <= guess && left > -harm * 0.4) offer(true, foe.health - worth * 4 - 1000);
    else if (push && (late || loss === 0)) offer(true, (late ? 0 : 400) + gap * 8 + foe.health * 0.05);
    else if (wanted && loss > 0 && (foe.health - guess) / loss < pause + 1) offer(false, 200 + left - worth);
    // Nothing falls before the next blow is ready: hit somebody whom nobody else hits, that one is safe.
    else if (fill && gap < reach + 2 && foe.health > harm * 1.9)
      offer(true, 500 + loss * 4 + gap * 6 - (foe.id === unit.target ? 60 : 0));
  }
  return best;
}

/** How far ahead it is wise to walk, while nobody knows where the enemies are. */
function limitOf(world: World, bot: Bot, line: LaneLine): number {
  const { team, skill } = bot;
  const careful = team.requests.some(({ kind }) => kind === 'careful');
  if (skill.macro === 0 || (bot.isCareless(world) && !careful)) return line.length;
  const missing = team.senses.missing(world, careful ? 3 : 9).length;
  const dead = team.senses.rivals.filter(({ alive }) => !alive).length;
  const patience = careful ? 1 : [9, 4, 3, 3][skill.macro];
  // Together with others there is nothing to fear.
  const friends = team.senses.alliesNear(bot.unit.x, bot.unit.y, 14).length - 1;
  return missing >= patience + friends + dead * 0.5 ? line.length * 0.5 : line.length;
}

/** Extra distance of somebody who is hurt, weaker than the other one or alone against a whole wave. */
function respect(bot: Bot, front: Front, push: boolean, fight: Fight): number {
  if (bot.skill.macro === 0) return bot.health < 0.35 ? 2 : 0;
  let extra = 0;
  if (fight.foes.length > 0 && fight.chances + bot.mood < 0.44) extra += 2.5;
  if (bot.health < 0.45) extra += 2.5;
  if (!push && front.enemyCount > front.ownCount + 2) extra += 2;
  return extra;
}

/** Enemy minions that are hitting this bot. */
const angry = (bot: Bot) =>
  bot.team.senses.enemies.filter(({ def, target }) => def.kind === 'minion' && target === bot.unit.id);

/** Where to stand along the lane. */
function standOf(world: World, bot: Bot, line: LaneLine, front: Front, push: boolean, fight: Fight): number {
  const { unit, profile, team } = bot;
  // Never stand in front of the own wave, and wait at the tower while there is none.
  const stay = (profile.spacing > 3 ? unit.stats.range + 0.6 : 2.4) + respect(bot, front, push, fight);
  let goal = front.home + 1.5;
  if (front.ownCount > 0 && front.own > front.home - 12) {
    goal = front.enemyCount > 0 ? Math.min(front.own, front.enemy - stay) : front.own - 3;
  }
  if (front.enemy < goal + stay) goal = Math.max(front.home - 3, front.enemy - stay);
  goal = Math.min(goal, limitOf(world, bot, line));
  if (push && team.party.has(bot)) goal = Math.min(goal, withOthers(bot, line, goal));
  const spot = line.point(goal);
  const tower = towerOver(world, bot, spot.x, spot.y);
  if (tower && !canStandAt(world, bot, tower)) goal = line.project(tower.x, tower.y).s - 12;
  return goal;
}

/** Nobody of a group walks ahead alone: the first ones wait for the others. */
function withOthers(bot: Bot, line: LaneLine, goal: number): number {
  const mates = [...bot.team.party].filter((mate) => mate !== bot && !mate.retreating && mate.unit.alive);
  if (mates.length < 2 || goal < line.length * 0.45) return goal;
  const at = mates.map(({ unit }) => line.project(unit.x, unit.y).s).sort((a, b) => b - a);
  return Math.max(line.length * 0.42, at[1] + 7);
}

/** Seconds between two trades. Without a pause both would only hit each other and nobody would farm. */
const TRADE_PAUSE = [20, 15, 11, 9];

/** Damage one minion does to somebody who has hit its champion, before it calms down. */
const MINION_ANGER = 32;

const crowdAround = ({ unit, team }: Bot) =>
  team.senses.enemies.filter(({ def, x, y }) => def.kind === 'minion' && hypot(x - unit.x, y - unit.y) < 7)
    .length;

/** Cheap hits against the other champion between two minions. Returns true when it did something. */
function trade(world: World, bot: Bot, foe: Unit, fight: Fight): boolean {
  const { unit, profile, skill, team } = bot;
  const gap = bot.distanceTo(foe);
  const edge = fight.chances + bot.mood;
  // Good players strike while the other one is busy with a minion, and leave when it hits back.
  const busy = foe.attackHitsAt > 0 || foe.cast !== null;
  const { time } = world;
  if (time > bot.tradeUntil && time < bot.tradeAt && edge < 0.62) return false;
  // The first blow opens a short window, in which everything else may follow.
  const open = () => {
    if (time <= bot.tradeUntil) return true;
    bot.tradeUntil = time + 0.9;
    bot.tradeAt = bot.tradeUntil + TRADE_PAUSE[skill.macro] * bot.rng.range(0.7, 1.3);
    return true;
  };
  // Minions answer for their champion. Against a full wave a trade is lost before it begins.
  const price = crowdAround(bot) * MINION_ANGER;
  const gain = attackDamage(unit, foe) * 2 + team.fighter(world, unit).burst * 0.5;
  if (skill.macro > 0 && (price > gain || bot.health < 0.45) && edge < 0.66) return false;
  const patient = skill.combos === 2 && !busy && edge < 0.6 && gap > 4 && bot.rng.next() < 0.75;
  if (!patient && edge > 0.4 && !team.leavesTo(world, bot, foe)) {
    if (profile.poke(bot.moment(world, foe, fight))) return open();
  }
  if (edge < 0.47 || towerOver(world, bot, foe.x, foe.y, -1)) return false;
  if (gap > unit.stats.range + 1.6 || unit.attackReadyAt > world.time) return false;
  bot.attack(world, foe);
  return open();
}

/** One step in a lane. `push` hits everything instead of waiting for last hits. */
export function lane(world: World, bot: Bot, index: number, push: boolean, fight: Fight): void {
  const { unit, team, profile } = bot;
  const line = team.lanes[index];
  const front = frontOf(world, team, index);
  const place = line.project(unit.x, unit.y);
  const support = bot.hero.role === 'support' && !push;
  bot.doing = push ? 'push' : 'lane';
  let goal = standOf(world, bot, line, front, push, fight);
  if (support) goal = besidePartner(bot, line, goal);

  const danger = towerOver(world, bot, unit.x, unit.y);
  if (danger && !canStandAt(world, bot, danger)) {
    const back = line.point(Math.min(goal, place.s - 6));
    bot.walk(world, back.x, back.y);
    return;
  }
  if (place.gap > 14) {
    const on = line.point(goal);
    bot.walk(world, on.x, on.y, 2);
    return;
  }

  // Out of the reach of those who are angry. They forget quickly.
  if (!push && bot.skill.macro > 0 && bot.health < 0.9 && angry(bot).length > 1) {
    const back = line.point(Math.max(0, place.s - 5));
    bot.walk(world, back.x, back.y);
    return;
  }

  if (helpFriends(world, bot, fight)) return;
  const foe = closestTo(unit, fight.foes);
  const near = team.senses.enemies.filter(
    ({ x, y, guarded }) => !guarded && hypot(x - unit.x, y - unit.y) <= WORK_RANGE + 2,
  );
  // A minion that is about to fall comes first, then the other champion.
  // The wave may go forward up to the middle, further on it only helps the other side.
  const fill = !danger && front.enemy < line.length * 0.6;
  const work = support ? null : pickMinion(world, bot, near, push, fill);
  if (foe && !danger && !(work?.now && !push) && trade(world, bot, foe, fight)) return;
  if (work && workOn(world, bot, work, near, push, fight, danger !== null)) return;

  // Nothing to last-hit: a building in reach is worth more than waiting.
  const building = nextBuilding(world, bot, index, place.s);
  const cover = building && towerOver(world, bot, building.x, building.y);
  if (building && fight.chances > 0.45 && (!cover || canStandAt(world, bot, cover))) {
    bot.doing = 'siege';
    bot.attack(world, building);
    return;
  }
  const { x, y } = line.point(goal);
  if (fight.foes.length === 0 && profile.prepare?.(bot.tools(world), x, y)) return;
  // Two in the same lane do not stand on the same spot.
  const side = support ? 2.4 : -1.2;
  const ahead = line.point(goal + 1);
  const wide = hypot(ahead.x - x, ahead.y - y) || 1;
  bot.linger(world, x - ((ahead.y - y) / wide) * side, y + ((ahead.x - x) / wide) * side);
}

/** Those who help stay close to whom they help. */
function besidePartner(bot: Bot, line: LaneLine, goal: number): number {
  const partner = bot.team.senses.champions.find(({ hero }) => hero?.role === 'low');
  if (!partner) return goal;
  const { s, gap } = line.project(partner.x, partner.y);
  if (gap > 12) return goal;
  const ahead = bot.profile.kind === 'tank' ? 2.5 : -1;
  return Math.min(goal + 2, s + ahead);
}

/** Last hits and pushing. Returns false when the minion is better left alone. */
function workOn(
  world: World,
  bot: Bot,
  { target, now, harm, loss }: Work,
  near: readonly Unit[],
  push: boolean,
  fight: Fight,
  under: boolean,
): boolean {
  const { unit, profile } = bot;
  if (towerOver(world, bot, target.x, target.y, -2) && !under && !push) return false;
  if (now) {
    const crowd = near.filter(({ def }) => def.kind === 'minion').length;
    // A blow that brings gold is not wasted on something louder.
    const falls = target.health <= harm * 1.15;
    if (push && crowd >= 3 && !falls && profile.clear(bot.moment(world, target, fight))) return true;
    bot.attack(world, target);
    return true;
  }
  // Close enough to strike in time, not closer. The hands watch for the moment.
  bot.strike = { target: target.id, harm, loss };
  const gap = bot.distanceTo(target) || 1;
  const reach = unit.stats.range + unit.def.radius + target.def.radius - 0.4;
  if (gap > reach) {
    const step = (gap - reach) / gap;
    bot.walk(world, unit.x + (target.x - unit.x) * step, unit.y + (target.y - unit.y) * step, 0.3);
  } else if (unit.order === 'move') bot.order(world, { type: 'stop' });
  return true;
}

/** Whether a lane is pushed on purpose or played for last hits. */
export function wantsPush(world: World, bot: Bot, index: number): boolean {
  if (world.time > GROUP_FROM - 120) return true;
  if (bot.skill.macro < 2) return false;
  // Nobody there to stop it: break the wave on the tower and take what falls down.
  const line = bot.team.lanes[index];
  const spot = line.point(line.length * 0.6);
  return !bot.team.senses.rivals.some(
    (rival) => rival.alive && bot.team.senses.presence(world, rival, spot.x, spot.y, 26) > 0.25,
  );
}
