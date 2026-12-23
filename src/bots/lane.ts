/** Life in a lane: stand behind the own wave, take last hits, poke, push. */
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { attackInterval } from '../sim/systems/combat.ts';
import type { Bot } from './bot.ts';
import { closestTo, isEscorted, judge, towerOver } from './fight.ts';
import { attackDamage } from './strength.ts';

/** Minions this far beside the lane still belong to it. */
const LANE_WIDTH = 12;
/** Distance to an enemy minion at which it is somebody's business. */
const WORK_RANGE = 11;
/** Minions hit in turns: only this share of the expected harm is certain. A blow too early is a blow lost. */
const SURE = 0.5;

export interface Front {
  /** Furthest own minion and closest enemy minion along the lane. */
  own: number;
  enemy: number;
  /** Own foremost tower and the next enemy one. */
  home: number;
  gate: number;
  ownCount: number;
  enemyCount: number;
}

export function frontOf(world: World, bot: Bot, lane: number): Front {
  const line = bot.team.lanes[lane];
  const front: Front = {
    own: -1,
    enemy: Number.POSITIVE_INFINITY,
    home: 6,
    gate: line.length,
    ownCount: 0,
    enemyCount: 0,
  };
  for (const { spawn, team, alive, def } of world.match!.structures) {
    if (!alive || (spawn.lane !== lane && spawn.lane !== -1)) continue;
    const { s } = line.project(spawn.x, spawn.y);
    if (team === bot.unit.team) {
      if (def.attack) front.home = Math.max(front.home, s);
    } else front.gate = Math.min(front.gate, s);
  }
  const { senses } = bot.team;
  for (const unit of senses.allies) {
    if ((unit.def.kind !== 'minion' && unit.def.kind !== 'monster') || unit.memory.lane !== lane) continue;
    front.own = Math.max(front.own, line.project(unit.x, unit.y).s);
    front.ownCount++;
  }
  let second = Number.POSITIVE_INFINITY;
  for (const unit of senses.enemies) {
    if (unit.def.kind !== 'minion') continue;
    const { s, gap } = line.project(unit.x, unit.y);
    if (gap > LANE_WIDTH) continue;
    if (s < front.enemy) {
      second = front.enemy;
      front.enemy = s;
    } else second = Math.min(second, s);
    front.enemyCount++;
  }
  // One that ran ahead does not make a front.
  if (front.enemyCount > 2) front.enemy = second;
  return front;
}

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
}

/** The minion that falls to one more attack, or the one that soon will. */
function pickMinion(world: World, bot: Bot, foes: readonly Unit[], push: boolean): Work | null {
  const { unit } = bot;
  const { projectileSpeed: flight, windup } = unit.def.attack!;
  // From the decision to the blow, with half a look of the bot in between.
  const swing = windup * attackInterval(unit) + 0.07;
  const incoming = pressure(bot);
  const ready = Math.max(0, unit.attackReadyAt - world.time);
  let best: Work | null = null;
  let bestScore = Infinity;
  const offer = (target: Unit, now: boolean, score: number) => {
    if (score >= bestScore) return;
    bestScore = score;
    best = { target, now };
  };
  for (const foe of foes) {
    if (foe.def.kind !== 'minion') continue;
    const gap = Math.hypot(foe.x - unit.x, foe.y - unit.y);
    if (gap > WORK_RANGE) continue;
    const harm = attackDamage(unit, foe);
    const walk =
      Math.max(0, gap - unit.stats.range - unit.def.radius - foe.def.radius) / unit.stats.moveSpeed;
    const delay = swing + Math.max(walk, ready) + (flight > 0 ? gap / flight : 0);
    const loss = incoming.get(foe.id) ?? 0;
    const left = foe.health - loss * delay * SURE;
    // Nobody gets all of them. Which ones are missed is decided per minion, not per look.
    const wanted = ((foe.id * 7919) % 100) / 100 <= bot.skill.lastHits;
    const worth = foe.def.worth?.gold ?? 0;
    if (wanted && left <= harm && left > -harm * 0.4) offer(foe, true, foe.health - worth * 4 - 1000);
    else if (push) offer(foe, true, gap * 8 + foe.health * 0.05);
    else if (wanted && loss > 0 && (left - harm) / loss < 2.5) offer(foe, false, 200 + left - worth);
    else if (bot.profile.spacing < 3 && foe.health > harm * 2.6) offer(foe, true, 500 + gap * 8);
  }
  return best;
}

/** One step in a lane. `push` hits everything instead of waiting for last hits. */
export function lane(world: World, bot: Bot, index: number, push: boolean): void {
  const { unit, team, profile } = bot;
  const line = team.lanes[index];
  const front = frontOf(world, bot, index);
  const place = line.project(unit.x, unit.y);
  const support = bot.hero.role === 'support' && !push;
  bot.doing = push ? 'push' : 'lane';

  // Never stand in front of the own wave, and wait at the tower while there is none.
  const stay = profile.spacing > 3 ? unit.stats.range + 0.6 : 2.4;
  let goal = front.home + 1.5;
  if (front.ownCount > 0 && front.own > front.home - 12) {
    goal = front.enemyCount > 0 ? Math.min(front.own, front.enemy - stay) : front.own - 3;
  }
  if (front.enemy < goal + stay) goal = Math.max(front.home - 3, front.enemy - stay);
  const spot = line.point(goal);
  const tower = towerOver(world, bot, spot.x, spot.y);
  if (tower && !isEscorted(world, bot, tower)) {
    goal = line.project(tower.x, tower.y).s - 12;
  }

  const danger = towerOver(world, bot, unit.x, unit.y);
  if (danger && !isEscorted(world, bot, danger)) {
    const back = line.point(Math.min(goal, place.s - 6));
    bot.walk(world, back.x, back.y);
    return;
  }
  if (place.gap > 14) {
    const on = line.point(goal);
    bot.walk(world, on.x, on.y, 2);
    return;
  }

  const fight = judge(world, bot, unit.x, unit.y);
  const foe = closestTo(unit, fight.foes);
  if (foe && !danger && fight.chances > 0.4) {
    const moment = bot.moment(world, foe, fight.friends, fight.foes, fight.chances);
    if (profile.poke(moment)) return;
  }

  const near = team.senses.enemies.filter(
    ({ x, y, guarded }) => !guarded && Math.hypot(x - unit.x, y - unit.y) <= WORK_RANGE + 2,
  );
  if (!support) {
    const work = pickMinion(world, bot, near, push);
    const minion = work?.target;
    if (minion && (!towerOver(world, bot, minion.x, minion.y, -2) || danger || push)) {
      if (!work.now) {
        // Close enough to strike in time, not closer.
        const gap = Math.hypot(minion.x - unit.x, minion.y - unit.y) || 1;
        const reach = unit.stats.range + unit.def.radius + minion.def.radius - 0.4;
        if (gap > reach) {
          const step = gap - reach;
          bot.walk(
            world,
            unit.x + ((minion.x - unit.x) / gap) * step,
            unit.y + ((minion.y - unit.y) / gap) * step,
            0.3,
          );
        } else if (unit.order === 'move') bot.order(world, { type: 'stop' });
        return;
      }
      const crowd = near.filter(({ def }) => def.kind === 'minion').length;
      const moment = bot.moment(world, minion, fight.friends, fight.foes, fight.chances);
      if (push && crowd >= 3 && profile.clear(moment)) return;
      bot.attack(world, minion);
      return;
    }
  }
  // Nothing to last-hit: a building in reach is worth more than waiting.
  const building = near.find(
    ({ def, x, y }) =>
      def.kind === 'structure' && Math.hypot(x - unit.x, y - unit.y) < unit.stats.range + def.radius + 5,
  );
  if (building && (!building.def.attack || isEscorted(world, bot, building)) && fight.chances > 0.45) {
    bot.doing = 'siege';
    bot.attack(world, building);
    return;
  }
  // A free moment in reach of the other champion.
  if (foe && fight.chances + bot.mood > 0.47 && !towerOver(world, bot, foe.x, foe.y, -1)) {
    const gap = Math.hypot(foe.x - unit.x, foe.y - unit.y);
    if (gap < unit.stats.range + 1.6 && unit.attackReadyAt <= world.time) {
      bot.attack(world, foe);
      return;
    }
  }
  const { x, y } = line.point(goal);
  // Two in the same lane do not stand on the same spot.
  const side = support ? 2.4 : -1.2;
  const ahead = line.point(goal + 1);
  const wide = Math.hypot(ahead.x - x, ahead.y - y) || 1;
  bot.walk(world, x - ((ahead.y - y) / wide) * side, y + ((ahead.x - x) / wide) * side, 1.2);
}
