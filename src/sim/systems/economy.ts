import { DT } from '../core/constants.ts';
import type { Hero } from '../core/hero.ts';
import { hypot } from '../core/math.ts';
import type { MatchRules } from '../core/rules.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { MAX_LEVEL } from './levels.ts';

export function heroesOf(world: World, team: number): Unit[] {
  return world.heroes.filter((unit) => unit.team === team);
}

/** Gold for one champion. `from` shows where it came from. */
export function giveGold(world: World, unit: Unit, amount: number, from: Unit | null): void {
  const { hero } = unit;
  if (!hero || amount <= 0) return;
  hero.gold += amount;
  hero.earned += amount;
  if (from) world.emit({ type: 'gold', unit: unit.id, amount, x: from.x, y: from.y });
}

export function updateIncome(world: World, rules: MatchRules): void {
  if (world.time < rules.income.from) return;
  for (const { hero } of world.heroes) {
    hero!.gold += rules.income.perSecond * DT;
    hero!.earned += rules.income.perSecond * DT;
  }
}

/** Experience needed to get from a level to the next one. */
export function neededFor(rules: MatchRules, level: number): number {
  return rules.experience.first + rules.experience.step * (level - 1);
}

export function giveExperience(world: World, rules: MatchRules, unit: Unit, amount: number): void {
  const { hero } = unit;
  if (!hero || unit.level >= MAX_LEVEL || amount <= 0) return;
  // Whoever is behind learns faster.
  let sum = 0;
  for (const other of world.heroes) sum += other.level;
  const behind = Math.max(0, sum / world.heroes.length - unit.level - 1);
  hero.experience += amount * (1 + behind * rules.experience.catchUp);
  while (unit.level < MAX_LEVEL && hero.experience >= neededFor(rules, unit.level)) {
    hero.experience -= neededFor(rules, unit.level);
    hero.points++;
    world.raiseLevel(unit);
  }
  if (unit.level >= MAX_LEVEL) hero.experience = 0;
}

/** Everybody close to the fallen unit learns, and a group shares. */
function shareExperience(world: World, rules: MatchRules, victim: Unit, amount: number, team: number): void {
  const near = world.heroes.filter(
    (unit) =>
      unit.team === team &&
      unit.alive &&
      hypot(unit.x - victim.x, unit.y - victim.y) <= rules.experience.range,
  );
  if (near.length === 0) return;
  const { shares } = rules.experience;
  const share = near.length === 1 ? 1 : shares[Math.min(shares.length - 1, near.length - 2)];
  for (const unit of near) giveExperience(world, rules, unit, amount * share);
}

/** The champion who gets the credit: the killer, its owner, or whoever hurt the victim last. */
export function creditFor(world: World, rules: MatchRules, victim: Unit, killer: Unit): Unit | null {
  if (killer.hero && killer.team !== victim.team) return killer;
  const owner = killer.owner ? world.unit(killer.owner) : undefined;
  if (owner?.hero && owner.team !== victim.team) return owner;
  let best: Unit | null = null;
  let latest = world.time - rules.bounty.memory;
  for (const [id, time] of victim.hero?.hurtBy ?? []) {
    const unit = world.unit(id);
    if (unit?.hero && time > latest) {
      latest = time;
      best = unit;
    }
  }
  return best;
}

/** What a champion is worth right now. */
export function bountyOf(rules: MatchRules, hero: Hero): number {
  const { base, min, max, perStreak, perDeath } = rules.bounty;
  const extra = hero.streak > 1 ? (hero.streak - 1) * perStreak : Math.min(0, hero.streak + 1) * perDeath;
  return Math.max(min, Math.min(max, base + extra));
}

export function rewardMinion(world: World, rules: MatchRules, victim: Unit, killer: Unit): void {
  const { worth } = victim.def;
  if (!worth) return;
  const steps = victim.level - 1;
  if (killer.hero) {
    giveGold(world, killer, worth.gold + (worth.goldGrowth ?? 0) * steps, victim);
    killer.hero.lastHits++;
    if (victim.def.kind === 'minion') tellAllies(world, rules, killer, victim);
  }
  const amount = worth.xp + (worth.xpGrowth ?? 0) * steps;
  if (victim.team !== 2) shareExperience(world, rules, victim, amount, 1 - victim.team);
  else shareExperience(world, rules, victim, amount, killer.team);
}

function tellAllies(world: World, rules: MatchRules, killer: Unit, victim: Unit): void {
  for (const unit of world.heroes) {
    if (unit === killer || unit.team !== killer.team || !unit.alive) continue;
    if (hypot(unit.x - victim.x, unit.y - victim.y) > rules.experience.range) continue;
    for (const effect of unit.effects.slice()) effect.def.onAllyKill?.(world, unit, killer, victim, effect);
  }
}

export function rewardTakedown(world: World, rules: MatchRules, victim: Unit, killer: Unit): void {
  const { hero } = victim;
  if (!hero) return;
  const credit = creditFor(world, rules, victim, killer);
  const bounty = bountyOf(rules, hero);
  const ended = hero.streak;
  hero.deaths++;
  hero.streak = Math.min(0, hero.streak) - 1;
  const since = world.time - rules.bounty.memory;
  const helpers = new Set<Unit>();
  for (const [id, time] of hero.hurtBy) {
    const unit = world.unit(id);
    if (unit?.hero && time >= since && unit.team !== victim.team) helpers.add(unit);
  }
  for (const unit of [...helpers, ...(credit ? [credit] : [])]) {
    for (const [id, time] of unit.hero!.helpedBy) {
      const friend = world.unit(id);
      if (friend?.hero && time >= since) helpers.add(friend);
    }
  }
  if (credit) helpers.delete(credit);
  hero.hurtBy.clear();
  hero.helpedBy.clear();
  if (!credit?.hero) {
    // Fell to minions or towers alone: no gold, but those nearby still learn.
    world.emit(note(victim, 0, [], 0, 0, ended, false));
    if (victim.team !== 2) {
      const amount = rules.experience.takedown.base + rules.experience.takedown.perLevel * victim.level;
      shareExperience(world, rules, victim, amount, 1 - victim.team);
    }
    return;
  }
  const first = !world.match!.firstTakedown;
  world.match!.firstTakedown = true;
  const gold = Math.round(bounty + (first ? rules.bounty.first : 0));
  giveGold(world, credit, gold, victim);
  credit.hero.kills++;
  credit.hero.streak = Math.max(0, credit.hero.streak) + 1;
  const pool = rules.bounty.base * rules.bounty.assists;
  for (const unit of helpers) {
    unit.hero!.assists++;
    if (unit.hero!.streak < 0) unit.hero!.streak = 0;
    giveGold(world, unit, Math.round(pool / Math.max(1, helpers.size)), victim);
  }
  // Those who took part learn even from far away.
  const amount = rules.experience.takedown.base + rules.experience.takedown.perLevel * victim.level;
  const { shares } = rules.experience;
  const party = [credit, ...helpers];
  const share = party.length === 1 ? 1 : shares[Math.min(shares.length - 1, party.length - 2)];
  for (const unit of party) giveExperience(world, rules, unit, amount * share);
  world.emit(
    note(
      victim,
      credit.id,
      [...helpers].map(({ id }) => id),
      gold,
      credit.hero.streak,
      ended,
      first,
    ),
  );
  for (const unit of party) {
    for (const effect of unit.effects.slice()) effect.def.onTakedown?.(world, unit, victim, effect);
  }
}

function note(
  victim: Unit,
  killer: number,
  helpers: number[],
  gold: number,
  run: number,
  ended: number,
  first: boolean,
) {
  const { id } = victim;
  return { type: 'takedown', unit: id, victim: id, killer, helpers, gold, run, ended, first } as const;
}

/** Seconds until a fallen champion returns. */
export function respawnTime(rules: MatchRules, level: number, time: number): number {
  const { base, perLevel, lateFrom, lateTo, lateShare, cap } = rules.death;
  const late = Math.min(1, Math.max(0, (time - lateFrom) / (lateTo - lateFrom)));
  return Math.min(cap, (base + perLevel * level) * (1 + late * lateShare));
}
