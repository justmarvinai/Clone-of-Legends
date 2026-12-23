/** Close quarters: whom to hit, when to leave, how to move while fighting. */
import type { Slot } from '../sim/core/constants.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { hasStatus } from '../sim/systems/status.ts';
import type { Bot } from './bot.ts';
import { attackDamage, chances, danger } from './strength.ts';

/** Distance within which champions take part in a fight. */
const ARENA = 13;
const TOWER_REACH = 8.6;

export interface Fight {
  friends: Unit[];
  foes: Unit[];
  chances: number;
}

/** Everybody who matters around a place, and how it would probably end. */
export function judge(world: World, bot: Bot, x: number, y: number, range = ARENA): Fight {
  const { senses } = bot.team;
  const friends = senses.alliesNear(x, y, range);
  const foes = senses.championsNear(x, y, range).filter((foe) => {
    const memory = senses.memory.get(foe.id);
    return memory !== undefined && world.time - memory.since >= bot.skill.reaction;
  });
  let own = 0;
  let their = 0;
  for (const unit of world.units) {
    if (!unit.alive || (unit.def.kind !== 'minion' && unit.def.kind !== 'structure')) continue;
    const gap = Math.hypot(unit.x - x, unit.y - y);
    if (unit.def.kind === 'structure') {
      if (!unit.def.attack || gap > TOWER_REACH + 3) continue;
      if (unit.team === bot.unit.team) own += danger(unit) * 0.8;
      else their += danger(unit) * 1.2;
    } else if (gap < 6) {
      if (unit.team === bot.unit.team) own += danger(unit) * 0.35;
      else their += danger(unit) * 0.6;
    }
  }
  return { friends, foes, chances: chances(friends, foes, own, their) };
}

/** The enemy tower that covers a place, if there is one. */
export function towerOver(world: World, bot: Bot, x: number, y: number, extra = 0.6): Unit | null {
  for (const tower of world.match?.structures ?? []) {
    if (tower.team === bot.unit.team || !tower.alive || !tower.def.attack) continue;
    if (Math.hypot(tower.x - x, tower.y - y) <= TOWER_REACH + tower.def.radius + extra) return tower;
  }
  return null;
}

/** Whether own minions keep a tower busy. */
export function isEscorted(world: World, bot: Bot, tower: Unit): boolean {
  if (tower.target === bot.unit.id) return false;
  let count = 0;
  for (const unit of world.units) {
    if (
      !unit.alive ||
      unit.team !== bot.unit.team ||
      (unit.def.kind !== 'minion' && unit.def.kind !== 'monster')
    )
      continue;
    if (Math.hypot(unit.x - tower.x, unit.y - tower.y) <= TOWER_REACH + tower.def.radius) count++;
  }
  return count >= 2;
}

/** The foe that falls soonest, counted from where the bot stands. */
function pickFoe(bot: Bot, foes: readonly Unit[]): Unit | null {
  const { unit } = bot;
  let best: Unit | null = null;
  let bestScore = Infinity;
  for (const foe of foes) {
    const gap = Math.hypot(foe.x - unit.x, foe.y - unit.y);
    const hits = foe.health / Math.max(1, attackDamage(unit, foe));
    const far = Math.max(0, gap - unit.stats.range - 1.5);
    const score = hits + far * 2.2 - (foe.id === unit.target ? 1.5 : 0);
    if (score < bestScore) {
      best = foe;
      bestScore = score;
    }
  }
  return best;
}

/** Things everybody carries: Talismans and items. Returns true when one was used. */
function helpYourself(world: World, bot: Bot, foe: Unit, fight: Fight, gap: number): boolean {
  const { unit } = bot;
  const { health } = bot;
  if (hasStatus(unit, 'stun') || hasStatus(unit, 'root'))
    return use(world, bot, 'talisman.unbind', unit.x, unit.y);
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
  return gap < 9 && health < 0.7 && use(world, bot, 'item.folding_screen', foe.x, foe.y);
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

/** Fights for a moment. Returns false when there is nobody to fight. */
export function engage(world: World, bot: Bot, fight: Fight): boolean {
  const { unit, profile } = bot;
  const foe = pickFoe(bot, fight.foes);
  if (!foe) return false;
  bot.doing = 'fight';
  const moment = bot.moment(world, foe, fight.friends, fight.foes, fight.chances);
  if (helpYourself(world, bot, foe, fight, moment.gap) || profile.fight(moment)) return true;
  const { gap, dirX, dirY } = moment;
  const reach = unit.stats.range + unit.def.radius + foe.def.radius;
  const waiting = unit.attackReadyAt > world.time + 0.12;
  // Ranged champions use the time between two attacks to keep their distance.
  if (waiting && unit.attackHitsAt === 0 && profile.spacing > 3) {
    const step = gap < profile.spacing - 0.6 ? -2.4 : gap > reach - 0.4 ? 1.8 : 0;
    if (step !== 0) {
      bot.walk(world, unit.x + dirX * step, unit.y + dirY * step, 0.4);
      return true;
    }
  }
  bot.attack(world, foe);
  return true;
}

/** Runs home, and throws something at whoever follows. */
export function retreat(world: World, bot: Bot, fight: Fight): void {
  const { unit, profile } = bot;
  bot.doing = 'retreat';
  const { hearths } = world.map.match!;
  const home = hearths[bot.team.senses.team];
  const foe = closestTo(unit, fight.foes);
  if (foe) {
    const moment = bot.moment(world, foe, fight.friends, fight.foes, fight.chances);
    const hunted = moment.gap < 7 && world.time - unit.lastDamagedAt < 1.2;
    if (moment.gap < 9 && (helpYourself(world, bot, foe, fight, moment.gap) || profile.flee(moment))) return;
    if (hunted && bot.health < 0.22) {
      const gap = Math.hypot(home.x - unit.x, home.y - unit.y) || 1;
      const x = unit.x + ((home.x - unit.x) / gap) * 6;
      const y = unit.y + ((home.y - unit.y) / gap) * 6;
      if (use(world, bot, 'talisman.blink', x, y)) return;
    }
  }
  bot.walk(world, home.x, home.y, 2);
}

export function closestTo(unit: Unit, others: readonly Unit[]): Unit | null {
  let best: Unit | null = null;
  let bestGap = Infinity;
  for (const other of others) {
    const gap = Math.hypot(other.x - unit.x, other.y - unit.y);
    if (gap >= bestGap) continue;
    best = other;
    bestGap = gap;
  }
  return best;
}
