/**
 * How would a fight end? A rough run of the next seconds from things everybody can see: health, level, items,
 * abilities that are ready, minions and towers.
 */
import type { Slot } from '../sim/core/constants.ts';
import { atRank } from '../sim/core/defs.ts';
import { abilityIn, type Unit } from '../sim/core/unit.ts';
import { profileOf } from './profiles/index.ts';
import type { Memory } from './senses.ts';
import { likelyRank } from './senses.ts';

const BASICS = ['Q', 'W', 'E', 'R'] as const;
/** Abilities miss now and then. */
const HITS = 0.7;
/** Seconds in which everybody throws in what is ready. */
const OPENING = 2;
const STEP = 0.5;
const SPAN = 8;

export interface Fighter {
  /** Raw damage it takes before somebody falls. */
  body: number;
  /** Raw damage per second, and extra damage in the opening. */
  steady: number;
  burst: number;
  /** Seconds for which it holds somebody. */
  hold: number;
  /** Seconds until it takes part. */
  delay: number;
}

/** Damage of one ability before resistances, as the profile of the champion rates it. */
export function punch(unit: Unit, slot: Slot, rank: number): number {
  const ability = abilityIn(unit, slot);
  if (!ability || rank <= 0) return 0;
  const profile = profileOf(unit.def.id);
  const own = profile.punch?.(unit, slot, rank);
  if (own !== undefined) return own;
  const { values } = ability.def;
  const at = (name: string) => (values[name] ? atRank(values[name], rank) : 0);
  const amount =
    at('damage') +
    at('attackShare') * unit.stats.attack +
    at('power') * unit.stats.power +
    at('healthShare') * unit.stats.health;
  return amount * (profile.weight[slot] ?? 1);
}

/** How much raw damage it takes before somebody falls. */
export function sturdiness(unit: Unit): number {
  const { armor, resist } = unit.stats;
  let shield = 0;
  for (const { amount } of unit.shields) shield += amount;
  return (unit.health + shield) * (1 + (armor + resist) / 200);
}

/** Damage per second of plain attacks. */
export function swings(unit: Unit): number {
  const { attack, attackSpeed, crit } = unit.stats;
  return attack * attackSpeed * (1 + crit * 0.75);
}

/** Damage of one attack after armor. */
export function attackDamage(unit: Unit, target: Unit): number {
  const armor = Math.max(0, target.stats.armor * (1 - unit.stats.piercePercent) - unit.stats.pierce);
  return (unit.stats.attack * 100) / (100 + armor);
}

/**
 * One champion as it counts in a fight. Of enemies nobody knows ranks and cooldowns: `memory` holds what the team
 * has seen, without it everything counts as ready.
 */
export function fighterOf(time: number, unit: Unit, own: boolean, memory?: Memory): Fighter {
  const profile = profileOf(unit.def.id);
  let burst = 0;
  let steady = swings(unit) * 0.85;
  let hold = 0;
  let mana = unit.mana;
  for (const slot of BASICS) {
    const ability = abilityIn(unit, slot);
    if (!ability) continue;
    const rank = own ? ability.rank : likelyRank(unit, slot);
    if (rank === 0) continue;
    const cost = atRank(ability.def.mana, rank);
    const readyAt = own ? ability.readyAt : (memory?.ready[slot] ?? 0);
    const amount = punch(unit, slot, rank) * HITS;
    if (mana < cost) continue;
    if (slot !== 'R') steady += amount / (atRank(ability.def.cooldown, rank) + 1.5);
    if (readyAt > time + 1) continue;
    mana -= cost;
    burst += amount;
    hold += profile.hold[slot] ?? 0;
  }
  return { body: sturdiness(unit), steady, burst, hold: hold * HITS, delay: 0 };
}

/** What minions, monsters and towers add to one side. They hit, but nobody counts on them to stand. */
export function helper(steady: number, delay = 0): Fighter {
  return { body: 0, steady, burst: 0, hold: 0, delay };
}

const left: { own: number[]; foe: number[] } = { own: [], foe: [] };

/**
 * Lets both sides fight for a few seconds. Everybody strikes the weakest who is there.
 * Returns 0 for a disaster, 0.5 for an even fight and 1 for a win without a scratch.
 */
export function outcome(own: readonly Fighter[], foes: readonly Fighter[]): number {
  const total = (side: readonly Fighter[]) => side.reduce((sum, { body }) => sum + body, 0);
  const ownTotal = total(own);
  const foeTotal = total(foes);
  if (foeTotal <= 0) return 1;
  if (ownTotal <= 0) return 0;
  fill(left.own, own);
  fill(left.foe, foes);
  const ownPace = pace(own, foes);
  const foePace = pace(foes, own);
  for (let t = 0; t < SPAN; t += STEP) {
    const out = output(own, left.own, t) * ownPace;
    const back = output(foes, left.foe, t) * foePace;
    spend(foes, left.foe, out, t);
    spend(own, left.own, back, t);
    if (!left.foe.some((body) => body > 0) || !left.own.some((body) => body > 0)) break;
  }
  const sum = (bodies: readonly number[]) => bodies.reduce((a, b) => a + b, 0);
  return 0.5 + (sum(left.own) / ownTotal - sum(left.foe) / foeTotal) / 2;
}

function fill(bodies: number[], side: readonly Fighter[]): void {
  bodies.length = side.length;
  side.forEach(({ body }, i) => {
    bodies[i] = body;
  });
}

/** Control of the other side takes away a share of the time to act. */
function pace(side: readonly Fighter[], others: readonly Fighter[]): number {
  const people = side.reduce((sum, { body }) => sum + (body > 0 ? 1 : 0), 0) || 1;
  const held = others.reduce((sum, { hold }) => sum + hold, 0);
  return 1 - Math.min(0.5, held / (people * SPAN * 0.7));
}

function output(side: readonly Fighter[], bodies: readonly number[], t: number): number {
  let sum = 0;
  side.forEach(({ body, steady, burst, delay }, i) => {
    if (t < delay || (body > 0 && bodies[i] <= 0)) return;
    sum += (steady + (t < delay + OPENING ? burst / OPENING : 0)) * STEP;
  });
  return sum;
}

function spend(side: readonly Fighter[], bodies: number[], amount: number, t: number): void {
  while (amount > 0) {
    let weakest = -1;
    for (let i = 0; i < bodies.length; i++) {
      if (bodies[i] <= 0 || side[i].delay > t) continue;
      if (weakest < 0 || bodies[i] < bodies[weakest]) weakest = i;
    }
    if (weakest < 0) return;
    const taken = Math.min(bodies[weakest], amount);
    bodies[weakest] -= taken;
    amount -= taken;
  }
}
