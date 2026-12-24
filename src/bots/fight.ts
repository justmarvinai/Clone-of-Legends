/** Close quarters: whom to hit, when to leave, how to move while fighting. */

import type { Slot } from '../sim/core/constants.ts';
import { hypot } from '../sim/core/math.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { hasStatus } from '../sim/systems/status.ts';
import type { Bot } from './bot.ts';
import { attackDamage, type Fighter, helper, outcome, sturdiness, swings } from './estimate.ts';
import { isFencedOff, isScreened, pastScreen } from './obstacles.ts';
import { TOWER_REACH } from './siege.ts';

/** Distance within which champions take part in a fight. */
const ARENA = 13;
/** Champions this close to each other are already in it. */
const TOGETHER = 7;
/** Seconds for which somebody who has just gone out of sight still counts. */
const LINGER = 2.5;

export interface Fight {
  friends: Unit[];
  /** Enemy champions in view. */
  foes: Unit[];
  /** 0 a disaster, 0.5 even, 1 a win without a scratch. */
  chances: number;
}

const ownSide: Fighter[] = [];
const foeSide: Fighter[] = [];

/** Everybody who matters around a place, and how it would probably end. */
export function judge(world: World, bot: Bot, x: number, y: number, range = ARENA): Fight {
  const { senses } = bot.team;
  const friends = senses.alliesNear(x, y, range);
  const late = (unit: Unit) => Math.max(0, hypot(unit.x - x, unit.y - y) - TOGETHER) / unit.stats.moveSpeed;
  ownSide.length = 0;
  foeSide.length = 0;
  for (const friend of friends) {
    const fleeing = friend !== bot.unit && bot.team.isLeaving(friend);
    if (fleeing) continue;
    ownSide.push({ ...bot.team.fighter(world, friend), delay: late(friend) });
  }
  // Somebody on the way there counts from the moment of arrival.
  if (!friends.includes(bot.unit)) {
    ownSide.push({ ...bot.team.fighter(world, bot.unit), delay: late(bot.unit) });
  }
  const foes: Unit[] = [];
  for (const rival of senses.rivals) {
    if (!rival.alive) continue;
    const memory = senses.memory.get(rival.id);
    if (!memory) continue;
    const unseen = world.time - memory.at;
    const gap = hypot(memory.x - x, memory.y - y);
    if (unseen < 0.15) {
      if (gap > range || world.time - memory.since < bot.skill.reaction) continue;
      foes.push(rival);
      foeSide.push({ ...bot.team.fighter(world, rival), delay: late(rival) });
    } else if (bot.skill.macro > 0 && unseen < LINGER && gap < range) {
      // It counts with the health somebody saw last.
      const fighter = bot.team.fighter(world, rival);
      const body = (fighter.body * memory.health * rival.stats.health) / Math.max(1, rival.health);
      foeSide.push({ ...fighter, body, delay: 1 });
    }
  }
  if (foes.length > 0) addHelpers(world, bot, x, y);
  for (const double of senses.doubles) {
    if (hypot(double.x - x, double.y - y) <= range && bot.fallsFor(world, double)) foes.push(double);
  }
  return { friends, foes, chances: Math.max(0, Math.min(1, outcome(ownSide, foeSide))) };
}

function addHelpers(world: World, bot: Bot, x: number, y: number): void {
  let own = 0;
  let their = 0;
  for (const unit of world.units) {
    if (!unit.alive) continue;
    const { kind } = unit.def;
    if (kind !== 'minion' && kind !== 'structure') continue;
    const gap = hypot(unit.x - x, unit.y - y);
    if (kind === 'structure') {
      if (!unit.def.attack || gap > TOWER_REACH + 2) continue;
      if (unit.team === bot.unit.team) own += swings(unit) * 0.8;
      else their += swings(unit) * 1.4;
    } else if (gap < 7) {
      // They only help while they are in reach, and theirs turn on whoever strikes first.
      if (unit.team === bot.unit.team) own += swings(unit) * 0.4;
      else their += swings(unit) * 0.9;
    }
  }
  if (own > 0) ownSide.push(helper(own));
  if (their > 0) foeSide.push(helper(their));
}

/** How far out of the way somebody goes for a target. Those with a short life stay behind. */
const EAGER: Readonly<Record<string, number>> = {
  tank: 1.6,
  fighter: 1.7,
  assassin: 1,
  marksman: 3.4,
  mage: 2.4,
  enchanter: 3,
};

/** Whether the attacks of this champion fly. */
const shoots = ({ unit }: Bot) => (unit.def.attack?.projectileSpeed ?? 0) > 0;

/** The foe that falls soonest, counted from where the bot stands. */
export function pickFoe(world: World, bot: Bot, foes: readonly Unit[]): Unit | null {
  const { unit, profile, team } = bot;
  let best: Unit | null = null;
  let bestScore = Infinity;
  for (const foe of foes) {
    const gap = hypot(foe.x - unit.x, foe.y - unit.y);
    const hits = foe.health / Math.max(1, attackDamage(unit, foe));
    const far = Math.max(0, gap - Math.max(unit.stats.range + 1.5, profile.reach * 0.7));
    let score = Math.min(12, hits) + far * EAGER[profile.kind];
    // Somebody behind a plate or a ring can wait.
    if (shoots(bot) ? isScreened(world, bot, foe.x, foe.y) : isFencedOff(world, bot, foe.x, foe.y))
      score += 6;
    if (foe.id === unit.target) score -= 1.5;
    if (foe.id === team.focus) score -= [0, 2, 3.5, 4][bot.skill.macro];
    // Whoever stands next to one's own back line is everybody's business.
    if (profile.kind === 'tank' && team.isPressed(foe)) score -= 3;
    if (score >= bestScore) continue;
    best = foe;
    bestScore = score;
  }
  return best;
}

/** Things everybody carries: Talismans and items. Returns true when one was used. */
function helpYourself(world: World, bot: Bot, foe: Unit, fight: Fight, gap: number): boolean {
  const { unit } = bot;
  const { health } = bot;
  if (bot.skill.combos > 0 && (hasStatus(unit, 'stun') || hasStatus(unit, 'root')))
    if (use(world, bot, 'talisman.unbind', unit.x, unit.y)) return true;
  const pressed = world.time - unit.lastDamagedAt < 1;
  if (pressed && health < 0.45) {
    for (const id of ['talisman.stoneskin', 'talisman.shared_breath']) {
      if (use(world, bot, id, unit.x, unit.y)) return true;
    }
  }
  if (gap < 7 && fight.chances > 0.4 && use(world, bot, 'talisman.cinder_trail', unit.x, unit.y)) return true;
  if (fight.friends.length > 1 && fight.foes.length > 1 && gap < 8) {
    for (const id of ['item.shared_umbrella', 'item.marchers_drum']) {
      if (use(world, bot, id, unit.x, unit.y)) return true;
    }
  }
  return gap < 9 && pressed && health < 0.6 && use(world, bot, 'item.folding_screen', foe.x, foe.y);
}

/** Uses a Talisman or item by its id. */
export function use(world: World, bot: Bot, id: string, x: number, y: number, target?: Unit): boolean {
  const ability = bot.unit.abilities.find(({ def }) => def.id === id);
  return (
    ability !== undefined &&
    bot.ready(world, ability.slot as Slot) &&
    bot.cast(world, ability.slot, x, y, target)
  );
}

/** The friend who needs help most, and how much. The bot itself counts, too. */
export function helpFriends(world: World, bot: Bot, fight: Fight): boolean {
  const { profile } = bot;
  if (!profile.help) return false;
  let best: Unit | null = null;
  let most = 0;
  for (const friend of fight.friends) {
    const gap = bot.distanceTo(friend);
    if (gap > 13) continue;
    const hurt = world.time - friend.lastDamagedAt < 1.2 ? 1 : 0;
    const close = fight.foes.some((foe) => hypot(foe.x - friend.x, foe.y - friend.y) < 7) ? 1 : 0;
    const need = (1 - friend.health / friend.stats.health) * 0.6 + hurt * 0.3 + close * 0.1;
    if (need <= most) continue;
    most = need;
    best = friend;
  }
  return best !== null && profile.help(bot.tools(world), best, most);
}

/** Fights for a moment. Returns false when there is nobody to fight. */
export function engage(world: World, bot: Bot, fight: Fight): boolean {
  const { unit, profile } = bot;
  const foe = pickFoe(world, bot, fight.foes);
  if (!foe) return false;
  bot.doing = 'fight';
  if (helpFriends(world, bot, fight)) return true;
  const moment = bot.moment(world, foe, fight);
  if (helpYourself(world, bot, foe, fight, moment.gap)) return true;
  // A friend who plays the champion of the player gets the last blow, if it lands anyway.
  if (!bot.team.leavesTo(world, bot, foe) && profile.fight(moment)) return true;
  // Nobody else to shoot at: around the plate.
  if (shoots(bot) && isScreened(world, bot, foe.x, foe.y)) {
    const spot = pastScreen(world, bot, foe.x, foe.y);
    if (spot) {
      bot.foe = null;
      bot.walk(world, spot.x, spot.y, 0.4);
      return true;
    }
  }
  bot.spot = standAt(world, bot, foe, fight.foes);
  bot.hold(world, foe);
  // Decided once per attack, so that it looks like a habit and not like trembling.
  if (unit.attackHitsAt > 0) bot.steps = bot.rng.next() < bot.skill.kite;
  const reach = unit.stats.range + unit.def.radius + foe.def.radius;
  const waiting = unit.attackReadyAt > world.time + 0.12;
  if (waiting && unit.attackHitsAt === 0 && profile.spacing > 3 && bot.steps && moment.gap < reach + 1) {
    if (bot.spot && hypot(bot.spot.x - unit.x, bot.spot.y - unit.y) > 0.4) {
      bot.walk(world, bot.spot.x, bot.spot.y, 0.4);
      return true;
    }
  }
  bot.attack(world, foe);
  return true;
}

/** Where a champion with a bow wants to stand next: in reach of the target, out of reach of everybody else. */
function standAt(world: World, bot: Bot, foe: Unit, foes: readonly Unit[]): { x: number; y: number } | null {
  const { unit, profile } = bot;
  if (profile.spacing < 3) return null;
  const gap = bot.distanceTo(foe) || 1;
  let pushX = 0;
  let pushY = 0;
  for (const other of foes) {
    const away = hypot(unit.x - other.x, unit.y - other.y) || 0.1;
    const wanted = other.stats.range < 3 ? profile.spacing : profile.spacing - 1.4;
    if (away >= wanted) continue;
    const weight = (wanted - away) / wanted;
    pushX += ((unit.x - other.x) / away) * weight;
    pushY += ((unit.y - other.y) / away) * weight;
  }
  const reach = unit.stats.range + unit.def.radius + foe.def.radius;
  let step = 2.2;
  if (pushX === 0 && pushY === 0) {
    if (gap <= reach - 0.4) return null;
    pushX = (foe.x - unit.x) / gap;
    pushY = (foe.y - unit.y) / gap;
    step = Math.min(1.8, gap - reach + 0.5);
  }
  const angle = Math.atan2(pushY, pushX);
  // With a rock behind the back it goes along the rock.
  for (const turn of [0, 0.6, -0.6, 1.2, -1.2]) {
    const x = unit.x + Math.cos(angle + turn) * step;
    const y = unit.y + Math.sin(angle + turn) * step;
    if (world.grid.walkable(x, y, unit.def.radius)) return { x, y };
  }
  return null;
}

/** Whether the bot alone brings somebody down within a moment. */
export function canFinish(bot: Bot, foe: Unit, fighter: Fighter, seconds = 2): boolean {
  const gap = bot.distanceTo(foe) - bot.unit.stats.range - 1.5;
  const walk = Math.max(0, gap) / bot.unit.stats.moveSpeed;
  if (walk > 1.2) return false;
  return fighter.burst + fighter.steady * Math.max(0.3, seconds - walk) > sturdiness(foe);
}

/** Runs home, and throws something at whoever follows. */
export function retreat(world: World, bot: Bot, fight: Fight): void {
  const { unit, profile } = bot;
  bot.doing = 'retreat';
  bot.foe = null;
  const { hearths } = world.map.match!;
  const home = hearths[bot.team.senses.team];
  if (helpFriends(world, bot, fight)) return;
  const foe = closestTo(unit, fight.foes);
  if (foe) {
    const moment = bot.moment(world, foe, fight);
    const hunted = moment.gap < 7 && world.time - unit.lastDamagedAt < 1.2;
    if (moment.gap < 9 && (helpYourself(world, bot, foe, fight, moment.gap) || profile.flee(moment))) return;
    if (hunted && bot.health < 0.22 && bot.skill.combos > 0) {
      const gap = hypot(home.x - unit.x, home.y - unit.y) || 1;
      const x = unit.x + ((home.x - unit.x) / gap) * 6;
      const y = unit.y + ((home.y - unit.y) / gap) * 6;
      if (use(world, bot, 'talisman.blink', x, y)) return;
      use(world, bot, 'talisman.slipstream', x, y);
    }
  }
  bot.walk(world, home.x, home.y, 2);
}

export function closestTo(unit: Unit, others: readonly Unit[]): Unit | null {
  let best: Unit | null = null;
  let bestGap = Infinity;
  for (const other of others) {
    const gap = hypot(other.x - unit.x, other.y - unit.y);
    if (gap >= bestGap) continue;
    best = other;
    bestGap = gap;
  }
  return best;
}
