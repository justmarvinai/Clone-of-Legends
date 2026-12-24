/** Last hits: who will strike a minion when, and which one is worth the next blow. */
import { hypot } from '../sim/core/math.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { attackInterval } from '../sim/systems/combat.ts';
import type { Bot } from './bot.ts';
import { GROUP_FROM } from './captain.ts';
import { attackDamage } from './estimate.ts';

/** Distance to an enemy minion at which it is somebody's business. */
export const WORK_RANGE = 11;
/** Share of a blow that must be left after hitting a minion for no gold, or somebody else gets it. */
const REST = 0.3;

export interface Work {
  target: Unit;
  /** Strike now, or stand ready because it will be time soon. */
  now: boolean;
  /** Damage the bot believes to deal. */
  harm: number;
}

/** Only blows that land this much earlier than the own one surely come first. */
const SURELY = 0.07;

/** Seconds from the decision to the blow. */
export function swingTime({ unit }: Bot, target: { x: number; y: number }): number {
  const { projectileSpeed, windup } = unit.def.attack!;
  const flight = projectileSpeed > 0 ? hypot(target.x - unit.x, target.y - unit.y) / projectileSpeed : 0;
  return windup * attackInterval(unit) + flight + 0.03;
}

/** Towers take a share of the health of a minion, everybody else deals damage. */
const blowOf = (striker: Unit, foe: Unit) =>
  striker.def.kind === 'structure' && foe.def.towerShare
    ? foe.stats.health * foe.def.towerShare
    : attackDamage(striker, foe);

/**
 * Damage others deal to a minion until a moment. A player sees this too: arms are raised, stones are in the air.
 * It is not certain, because anybody may turn to somebody else.
 */
export function harmUntil(world: World, bot: Bot, foe: Unit, until: number): number {
  let harm = 0;
  for (const ally of bot.team.senses.allies) {
    if (ally.target !== foe.id || ally === bot.unit || !ally.def.attack) continue;
    if (ally.def.kind !== 'minion' && ally.def.kind !== 'structure') continue;
    const gap = hypot(ally.x - foe.x, ally.y - foe.y);
    if (gap > ally.stats.range + ally.def.radius + foe.def.radius + 0.5) continue;
    const { projectileSpeed, windup } = ally.def.attack;
    const every = attackInterval(ally);
    const launch =
      ally.attackHitsAt > 0 ? ally.attackHitsAt : Math.max(world.time, ally.attackReadyAt) + windup * every;
    const first = launch + (projectileSpeed > 0 ? gap / projectileSpeed : 0);
    if (until - SURELY > first)
      harm += blowOf(ally, foe) * (1 + Math.floor((until - SURELY - first) / every));
  }
  for (const { active, target, source, speed, x, y } of world.projectiles) {
    if (!active || target !== foe || source === bot.unit || source.team !== bot.unit.team) continue;
    if (world.time + hypot(x - foe.x, y - foe.y) / speed < until - SURELY) harm += blowOf(source, foe);
  }
  return harm;
}

/** A player of the own side stands close enough to take this one. */
const isForPlayer = ({ team }: Bot, foe: Unit) =>
  team.humans.some(
    ({ alive, stats, x, y }) => alive && hypot(x - foe.x, y - foe.y) < Math.max(4, stats.range + 2.5),
  );

/** Looks random, but stays the same for one minion. From 0 to 1. */
const luck = (id: number, salt: number) => ((id * salt) % 101) / 101;

/**
 * The minion that falls to one more blow, or the one that soon will. `push` hits everything, `fill` allows blows
 * for no gold while nothing falls soon.
 */
export function pickMinion(
  world: World,
  bot: Bot,
  foes: readonly Unit[],
  push: boolean,
  fill: boolean,
): Work | null {
  const { unit, skill } = bot;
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
    const lands = world.time + swingTime(bot, foe) + 0.02 + Math.max(walk, ready);
    const left = foe.health - harmUntil(world, bot, foe, lands);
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
      best = { target: foe, now, harm: guess };
    };
    if (wanted && left <= guess) {
      // Whoever is lost already may still be saved by a friend who looks elsewhere.
      if (left > -harm * 0.4) offer(true, (left > 0 ? -1000 : -500) + foe.health - worth * 4);
      continue;
    }
    // What is left of it when the blow after this one lands.
    const later = foe.health - harmUntil(world, bot, foe, lands + pause);
    if (wanted && later <= guess) offer(false, 200 + left - worth);
    const safe = later - harm > harm * REST;
    if (push && (late || safe)) offer(true, (late ? 0 : 400) + gap * 8 + foe.health * 0.05);
    else if (fill && gap < reach + 2 && safe)
      offer(true, 500 + gap * 6 + foe.health * 0.02 - (foe.id === unit.target ? 60 : 0));
  }
  return best;
}
