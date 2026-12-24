import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { interruptCast } from './casting.ts';
import { killUnit } from './death.ts';
import { noteFight, strengthOf } from './status.ts';

export type DamageType = 'physical' | 'magic' | 'true';

/** Where damage comes from. `effect` is everything that items, Oaths, buffs and passives add. */
export type DamageCause = 'attack' | 'ability' | 'effect';

export interface DamageInfo {
  source: Unit;
  target: Unit;
  amount: number;
  type: DamageType;
  cause: DamageCause;
  crit: boolean;
  /** Hits everything in a place instead of one target. */
  area: boolean;
  visual: string;
  dirX: number;
  dirY: number;
}

export const CRIT_MULTIPLIER = 1.75;

/** Share of damage that gets through the target's resistance. */
export function mitigation(resistance: number, piercePercent: number, pierce: number): number {
  const effective = Math.max(0, resistance * (1 - piercePercent) - pierce);
  return 100 / (100 + effective);
}

/**
 * The one place where health is lost. Returns the damage dealt to health and shields.
 * Order: source effects → target effects → resistance → shields → health → effects that follow → death.
 */
export function dealDamage(world: World, info: DamageInfo): number {
  const { source, target } = info;
  if (!target.alive || info.amount <= 0 || target.guarded) return 0;
  if (target.def.brittle) return chip(world, info);
  for (const effect of source.effects) effect.def.beforeDamageDealt?.(world, source, info, effect);
  for (const effect of target.effects) effect.def.beforeDamageTaken?.(world, target, info, effect);
  if (info.amount <= 0) return 0;

  let amount = info.amount;
  if (info.type !== 'true') {
    const { stats } = source;
    amount *=
      info.type === 'physical'
        ? mitigation(target.stats.armor, stats.piercePercent, stats.pierce)
        : mitigation(target.stats.resist, stats.magicPiercePercent, stats.magicPierce);
  }
  const dealt = amount;
  for (const shield of target.shields) {
    const absorbed = Math.min(shield.amount, amount);
    shield.amount -= absorbed;
    amount -= absorbed;
    if (amount <= 0) break;
  }
  target.health -= amount;
  if (target.def.undying) target.health = Math.max(1, target.health);
  hurt(world, info, dealt);
  if (info.cause === 'attack' && source.stats.lifesteal > 0) {
    heal(world, source, dealt * source.stats.lifesteal, source);
  }
  for (const effect of source.effects.slice())
    effect.def.afterDamageDealt?.(world, source, info, dealt, effect);
  for (const effect of target.effects.slice())
    effect.def.afterDamageTaken?.(world, target, info, dealt, effect);
  if (target.health <= 0) killUnit(world, target, source);
  return dealt;
}

/** Lanterns and the like break after a number of attacks, however strong. */
function chip(world: World, info: DamageInfo): number {
  if (info.cause !== 'attack') return 0;
  info.target.health -= 1;
  hurt(world, info, 1);
  if (info.target.health <= 0) killUnit(world, info.target, info.source);
  return 1;
}

function hurt(world: World, info: DamageInfo, dealt: number): void {
  const { source, target } = info;
  target.lastDamagedAt = world.time;
  target.lastDamagedBy = source.id;
  noteFight(world, source, target);
  if (source.hero) {
    const { damage } = source.hero;
    if (target.def.kind === 'champion') damage.champions += target.def.decoy ? 0 : dealt;
    else if (target.def.kind === 'structure') damage.structures += dealt;
    else if (target.def.kind === 'monster') damage.monsters += dealt;
  }
  if (target.hero) target.hero.taken += dealt;
  if (target.cast?.ability.def.channel) interruptCast(world, target);
  world.emit({
    type: 'damage',
    source: source.id,
    target: target.id,
    amount: dealt,
    damageType: info.type,
    crit: info.crit,
    visual: info.visual,
    x: target.x,
    y: target.y,
    dirX: info.dirX,
    dirY: info.dirY,
  });
}

/** Returns the health really gained. Without a helper the healing is the unit's own nature. */
export function heal(world: World, target: Unit, amount: number, helper?: Unit): number {
  if (!target.alive || amount <= 0) return 0;
  const strong = amount * (1 + (helper?.stats.healPower ?? 0)) * (1 - strengthOf(target, 'wound'));
  const gained = Math.min(strong, target.stats.health - target.health);
  target.health += gained;
  if (gained > 0) world.emit({ type: 'heal', target: target.id, amount: gained });
  if (helper?.hero) helper.hero.healed += gained;
  if (helper) remember(world, helper, target, strong);
  for (const effect of target.effects.slice()) {
    effect.def.onHealed?.(world, target, gained, strong - gained, effect);
  }
  return gained;
}

/** A layer that takes damage before health does. */
export function giveShield(
  world: World,
  target: Unit,
  amount: number,
  seconds: number,
  helper: Unit,
): number {
  if (!target.alive || amount <= 0) return 0;
  const strong = amount * (1 + helper.stats.healPower);
  target.shields.push({ amount: strong, until: world.time + seconds });
  if (helper.hero) helper.hero.healed += strong;
  remember(world, helper, target, strong);
  return strong;
}

function remember(world: World, helper: Unit, target: Unit, amount: number): void {
  if (helper !== target) target.hero?.helpedBy.set(helper.id, world.time);
  for (const effect of helper.effects.slice()) effect.def.onHelp?.(world, helper, target, amount, effect);
}

/**
 * Critical hits with bad-luck protection: the chance climbs with every miss, so streaks are rare
 * while the long-run rate stays close to the stat.
 */
export function rollCrit(world: World, unit: Unit): boolean {
  const chance = Math.min(1, unit.stats.crit);
  if (chance <= 0) return false;
  if (chance >= 1) return true;
  const step = critStep(chance);
  unit.critMisses++;
  if (world.rng.next() >= step * unit.critMisses) return false;
  unit.critMisses = 0;
  return true;
}

const critSteps = new Map<number, number>();

/** Finds the per-miss increase that yields the wanted average rate. */
export function critStep(chance: number): number {
  const key = Math.round(chance * 1000);
  const known = critSteps.get(key);
  if (known !== undefined) return known;
  let low = 0;
  let high = chance;
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    if (averageRate(middle) > chance) high = middle;
    else low = middle;
  }
  critSteps.set(key, high);
  return high;
}

function averageRate(step: number): number {
  let expected = 0;
  let survive = 1;
  for (let n = 1; survive > 1e-9 && n < 100000; n++) {
    const p = Math.min(1, step * n);
    expected += n * survive * p;
    survive *= 1 - p;
    if (p >= 1) break;
  }
  return 1 / expected;
}
