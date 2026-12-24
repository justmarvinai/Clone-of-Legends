/** Twice per second: what does this bot do next? Every job gets a score, the current one a little extra. */
import { hypot } from '../sim/core/math.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import type { Bot } from './bot.ts';
import { GROUP_FROM } from './captain.ts';
import { type Fight, judge } from './fight.ts';
import { frontOf } from './front.ts';
import { follows } from './pings.ts';
import { goldGoal } from './shopping.ts';
import { towerOver } from './siege.ts';
import { findWard } from './wards.ts';
import { campCost, findGank } from './wild.ts';

export type JobKind =
  'lane' | 'side' | 'camp' | 'gank' | 'assist' | 'help' | 'objective' | 'ward' | 'home' | 'wait';

export interface Job {
  kind: JobKind;
  score: number;
  lane: number;
  x: number;
  y: number;
  target: number;
}

/** A new job has to be this much better. */
const INERTIA = 6;
/** Gold that has to come in before a bot looks into the shop again. */
const FRESH_GOLD = 500;
/** What hiding next to a lane is worth. A camp that is back within about eight seconds is better. */
const LURK = 38;

export function planJob(world: World, bot: Bot, fight: Fight): void {
  const { team, unit, skill, hero } = bot;
  const jobs: Job[] = [];
  const offer = (kind: JobKind, score: number, extra: Partial<Job> = {}) => {
    if (score > 0) jobs.push({ kind, score, lane: -1, x: unit.x, y: unit.y, target: 0, ...extra });
  };
  offer('wait', 5);
  offer('home', homeward(world, bot, fight.foes.length));
  const waiting = waitsForWave(world, bot);
  if (team.party.has(bot)) offer('objective', waiting ? 42 : Math.max(45, team.urgency));
  if (team.sideBot === bot && team.sideLane >= 0) offer('side', 58, { lane: team.sideLane });
  if (bot.lane >= 0) offer('lane', laneScore(world, bot), { lane: bot.lane });
  else {
    const { index, cost } = campCost(world, bot);
    if (index >= 0) offer('camp', 47 - cost * 0.32, { target: index });
    // While all camps are empty, a hunter shows up near a lane instead of standing in a clearing.
    if (index >= 0 && skill.macro >= 1) offer('wait', LURK);
    // With nothing to hunt, a lane without a defender is worth a visit.
    if (index < 0) offer('lane', 20, { lane: 1 });
    const open = skill.macro >= 1 ? findOpenLane(world, bot) : null;
    if (open) offer('side', open.score, { lane: open.lane });
  }
  // While the group waits for its wave, a camp by the way is better than standing around.
  if (waiting && bot.lane >= 0 && skill.macro >= 1) {
    const { index, cost } = campCost(world, bot);
    if (index >= 0 && cost < 14) offer('camp', 50 - cost * 0.4, { target: index });
  }
  const gank = findGank(world, bot);
  if (gank)
    offer('gank', gank.score * bot.temper.wander, { target: gank.foe.id, x: gank.foe.x, y: gank.foe.y });
  const assist = findAssist(world, bot);
  if (assist) offer('assist', assist.score, { target: assist.foe.id, x: assist.foe.x, y: assist.foe.y });
  for (const request of team.requests) {
    if (request.kind !== 'help' && request.kind !== 'attack') continue;
    if (!follows(bot, request)) continue;
    const { chances, foes } = judge(world, bot, request.x, request.y, 15);
    if (foes.length > 0 && chances < 0.32) continue;
    const { x, y, target } = request;
    offer('help', 66 - bot.distanceTo(request) * 0.3, { x, y, target });
  }
  const ward = fight.foes.length === 0 && !bot.retreating ? findWard(world, bot) : null;
  if (ward) offer('ward', ward.score, { x: ward.x, y: ward.y });

  const { job } = bot;
  let best = jobs[0];
  for (const candidate of jobs) {
    const same =
      candidate.kind === job.kind && (candidate.lane === job.lane || candidate.target === job.target);
    if (same) candidate.score += INERTIA;
    if (candidate.score > best.score) best = candidate;
  }
  // Late to the party, now and then.
  if (best.kind !== job.kind && bot.isCareless(world) && bot.rng.next() < 0.6 && hero.role !== 'wild') {
    const old = jobs.find(({ kind }) => kind === job.kind);
    if (old && old.kind !== 'home') best = old;
  }
  bot.job = best;
  bot.scores = jobs
    .map(({ kind, score }) => ({ name: kind as string, score }))
    .sort((a, b) => b.score - a.score);
  bot.planAt = world.time + (skill.macro >= 2 ? 0.4 : 0.55);
}

/** The group wants to push, but the wave it needs is still far behind. */
function waitsForWave(world: World, { team }: Bot): boolean {
  const { objective } = team;
  if (objective.kind !== 'push') return false;
  const front = frontOf(world, team, objective.lane);
  return front.enemyCount === 0 && front.own < front.home - 14;
}

/** A lane that enemies push while nobody of the own side is there. Their minions are gold for whoever comes. */
function findOpenLane(world: World, bot: Bot): { lane: number; score: number } | null {
  const { team } = bot;
  let best: { lane: number; score: number } | null = null;
  team.lanes.forEach((line, lane) => {
    const { enemy, enemyCount, home } = frontOf(world, team, lane);
    if (enemyCount < 3 || enemy > home + 24) return;
    const spot = line.point(enemy);
    const owned = team.senses.champions.some(
      (mate) => mate !== bot.unit && hypot(mate.x - spot.x, mate.y - spot.y) < 26,
    );
    if (owned || team.influence.risk(spot.x, spot.y, bot.unit) > 0.45) return;
    const score = 50 - bot.distanceTo(spot) * 0.2;
    if (!best || score > best.score) best = { lane, score };
  });
  return best;
}

/** The own lane is worth more when a wave is about to break on the own tower. */
function laneScore(world: World, bot: Bot): number {
  const front = frontOf(world, bot.team, bot.lane);
  const crash = front.enemyCount > 2 && front.enemy < front.home + 10 ? 9 : 0;
  const late = world.time > GROUP_FROM && bot.skill.macro > 0 ? -4 : 0;
  return 40 + crash + late;
}

/** How much a bot wants to go home: health, mana, and gold that buys something. */
function homeward(world: World, bot: Bot, foes: number): number {
  const { health, mana, unit, hero, team, skill } = bot;
  let score = 0;
  if (health < 0.5) score += (0.5 - health) * 150;
  if (unit.stats.mana > 0 && mana < 0.22 && health < 0.75) score += (0.22 - mana) * 110;
  // Nobody goes shopping while the way to the Daywell is open.
  if (foes > 0 || (skill.macro >= 1 && (team.finishing || team.isEnding()))) return score;
  const { gold } = hero;
  if (gold >= bot.purse + FRESH_GOLD) {
    const goal = goldGoal(world, bot);
    const { kind } = team.objective;
    if (team.party.has(bot)) {
      // With the others only for something big, and never away from a building or giant under attack.
      const busy = kind !== 'push' || bot.doing === 'siege';
      if (!busy && goal < Infinity && gold >= Math.min(goal, 2200) && gold > 900) score += team.urgency + 8;
    } else if (goal < Infinity && gold >= Math.min(goal, 1400) && gold > (health < 0.6 ? 700 : 1100)) {
      score += 48 + Math.min(12, gold / 400);
      if (skill.macro >= 1 && bot.lane >= 0) {
        // First send the wave to the other tower, then nothing is lost at home.
        const front = frontOf(world, team, bot.lane);
        if (front.enemyCount > 2 && front.enemy < front.home + 14) score -= 16;
      }
    }
  }
  return score;
}

/** Friends who are fighting nearby and could need one more. */
function findAssist(world: World, bot: Bot): { foe: Unit; score: number } | null {
  const { team, skill, unit } = bot;
  if (skill.macro === 0 && bot.hero.role !== 'support') return null;
  if (bot.health < 0.45) return null;
  const reach = [16, 32, 42, 42][skill.macro] * bot.temper.wander;
  let best: { foe: Unit; score: number } | null = null;
  for (const foe of team.senses.enemyChampions) {
    const gap = bot.distanceTo(foe);
    if (gap > reach || gap < 9) continue;
    const friend = team.senses.champions.find(
      (ally) =>
        ally !== unit &&
        world.time - ally.lastFoughtAt < 2 &&
        !team.isLeaving(ally) &&
        hypot(ally.x - foe.x, ally.y - foe.y) < 10,
    );
    if (!friend) continue;
    const { chances } = judge(world, bot, foe.x, foe.y, 14);
    if (chances + bot.mood < 0.45) continue;
    if (towerOver(world, bot, foe.x, foe.y) && chances < skill.dive) continue;
    const player = team.humans.includes(friend) ? 6 : 0;
    const score = 56 + (chances - 0.5) * 24 - gap * 0.45 + player;
    if (!best || score > best.score) best = { foe, score };
  }
  return best;
}
