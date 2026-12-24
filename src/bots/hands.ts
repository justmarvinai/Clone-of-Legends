/** What fingers do between two thoughts: step out of the way, step around between two attacks, strike in time. */
import { hypot } from '../sim/core/math.ts';
import type { World } from '../sim/core/world.ts';
import { attackInterval, inAttackRange } from '../sim/systems/combat.ts';
import { canMove, currentSpeed } from '../sim/systems/status.ts';
import type { Bot } from './bot.ts';
import { secondsUntil, strikes, type Threat } from './threats.ts';

/** Distances and number of directions that are looked at for a way out. */
const STEPS = [0.7, 1.4, 2.1, 2.9, 3.8];
const WAYS = 12;
/** Room between the own body and the danger. */
const MARGIN = 0.2;

export function moveHands(world: World, bot: Bot): void {
  const { unit } = bot;
  if (!unit.alive || unit.cast?.ability.def.channel || unit.motion?.forced) return;
  if (world.time < bot.dodgingUntil) return;
  if (dodge(world, bot)) return;
  if (world.time < bot.foeUntil && bot.foe) stepAround(world, bot);
  else if (bot.strike) strikeInTime(world, bot);
}

/** Dangers this bot has noticed in time. Whether it does is decided once for each of them. */
function noticed(world: World, bot: Bot): Threat[] {
  const { skill, rolls, unit } = bot;
  return bot.team.threats.list.filter((threat) => {
    if (world.time - threat.since < skill.reaction) return false;
    if (hypot(threat.x - unit.x, threat.y - unit.y) > threat.length + threat.reach + 6) return false;
    let seen = rolls.get(threat.key);
    if (seen === undefined) {
      seen = bot.rng.next() < skill.dodge;
      if (rolls.size > 60) rolls.clear();
      rolls.set(threat.key, seen);
    }
    return seen;
  });
}

function dodge(world: World, bot: Bot): boolean {
  const { unit } = bot;
  if (bot.team.threats.list.length === 0) return false;
  const radius = unit.def.radius + MARGIN;
  const threats = noticed(world, bot);
  const danger = threats.find((threat) => strikes(threat, unit.x, unit.y, radius));
  if (!danger) return false;
  const left = secondsUntil(world.time, danger, unit.x, unit.y);
  // Too far away to matter yet: a step now would only be a hint for the one who aims.
  if (left > 1.1 || left <= 0) return false;
  if (!isWorthIt(world, bot, danger, left)) return false;
  const way = canMove(unit) ? wayOut(world, bot, threats, radius, left) : null;
  if (way) {
    bot.order(world, { type: 'move', x: way.x, y: way.y });
    bot.dodgingUntil = world.time + way.seconds;
    bot.dodged++;
    return true;
  }
  const { profile } = bot;
  if (bot.skill.combos === 0 || !profile.evade) return false;
  // Not enough time to walk: a leap to the side, if there is one.
  const side = danger.shape === 'line' ? sideOf(danger, unit.x, unit.y) : outward(danger, unit.x, unit.y);
  if (!profile.evade(bot.tools(world), side.x, side.y)) return false;
  bot.dodgingUntil = world.time + 0.25;
  return true;
}

/** Every step aside costs something: an attack that is under way, a target out of reach. */
function isWorthIt(world: World, bot: Bot, { harm, holds }: Threat, left: number): boolean {
  const { unit, skill } = bot;
  // Beginners jump away from everything they see.
  if (skill.combos === 0 || holds) return true;
  const { armor, resist } = unit.stats;
  const share = harm / (1 + (armor + resist) / 200) / Math.max(1, unit.health);
  const swing = unit.attackHitsAt > 0 ? unit.attackHitsAt - world.time : 0;
  // The blow lands first, and there is still time afterwards.
  if (swing > 0 && (swing < left - 0.35 || share < 0.1)) return false;
  return share > (world.time < bot.foeUntil ? 0.05 : 0.02);
}

function sideOf(threat: Threat, x: number, y: number): { x: number; y: number } {
  const aside = (x - threat.x) * -threat.dirY + (y - threat.y) * threat.dirX;
  const sign = aside >= 0 ? 1 : -1;
  return { x: -threat.dirY * sign, y: threat.dirX * sign };
}

function outward(threat: Threat, x: number, y: number): { x: number; y: number } {
  const gap = hypot(x - threat.x, y - threat.y) || 1;
  return { x: (x - threat.x) / gap, y: (y - threat.y) / gap };
}

/** The shortest walk to a place where nothing strikes, away from enemies when there is a choice. */
function wayOut(world: World, bot: Bot, threats: readonly Threat[], radius: number, left: number) {
  const { unit } = bot;
  const speed = Math.max(1, currentSpeed(unit));
  const { x: homeX, y: homeY } = world.map.match?.hearths[bot.team.senses.team] ?? { x: 0, y: 0 };
  const home = Math.atan2(homeY - unit.y, homeX - unit.x);
  // In a fight it stays close enough to go on with it.
  const foe = world.time < bot.foeUntil && bot.foe?.alive ? bot.foe : null;
  const arm = foe ? unit.stats.range + unit.def.radius + foe.def.radius : 0;
  for (const step of STEPS) {
    if (step / speed > left + 0.06) return null;
    let best: { x: number; y: number; seconds: number } | null = null;
    let bestScore = -Infinity;
    for (let i = 0; i < WAYS; i++) {
      const angle = (i / WAYS) * Math.PI * 2;
      const x = unit.x + Math.cos(angle) * step;
      const y = unit.y + Math.sin(angle) * step;
      if (!world.grid.walkable(x, y, unit.def.radius)) continue;
      if (threats.some((threat) => strikes(threat, x, y, radius))) continue;
      let score = Math.cos(angle - (bot.retreating ? home : unit.facing)) + Math.cos(angle - home) * 0.3;
      if (foe) score -= Math.max(0, hypot(foe.x - x, foe.y - y) - arm) * 1.5;
      if (score <= bestScore) continue;
      bestScore = score;
      best = { x, y, seconds: step / speed };
    }
    if (best) return best;
  }
  return null;
}

/** Ranged champions keep their distance while the weapon is not ready, and strike again the moment it is. */
function stepAround(world: World, bot: Bot): void {
  const { unit, foe, profile, skill } = bot;
  if (!foe?.alive || unit.attackHitsAt > 0 || unit.cast || !bot.team.senses.enemies.includes(foe)) return;
  const wait = unit.attackReadyAt - world.time;
  if (wait <= 0.04) {
    if (inAttackRange(unit, foe)) bot.attack(world, foe);
    return;
  }
  if (profile.spacing < 3 || !bot.steps || !canMove(unit) || wait < 0.1) return;
  // Only so far that the next attack is not late.
  const { x, y } = bot.spot ?? unit;
  if (hypot(x - unit.x, y - unit.y) < 0.3) return;
  if (skill.kite > 0) bot.walk(world, x, y, 0.3);
}

/** Waits for the moment in which one blow is enough. */
function strikeInTime(world: World, bot: Bot): void {
  const { unit, strike } = bot;
  if (!strike) return;
  const target = world.unit(strike.target);
  if (!target?.alive || unit.attackHitsAt > 0 || unit.attackReadyAt > world.time) return;
  if (target.health - strike.loss * swingTime(bot, target) * 0.6 > strike.harm) return;
  bot.attack(world, target);
  bot.strike = null;
}

/** Seconds from the decision to the blow. */
export function swingTime({ unit }: Bot, target: { x: number; y: number }): number {
  const { projectileSpeed, windup } = unit.def.attack!;
  const flight = projectileSpeed > 0 ? hypot(target.x - unit.x, target.y - unit.y) / projectileSpeed : 0;
  return windup * attackInterval(unit) + flight + 0.03;
}
