import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { killUnit } from './death.ts';

export type DamageType = 'physical' | 'magic' | 'true';

export interface DamageInfo {
  source: Unit;
  target: Unit;
  amount: number;
  type: DamageType;
  crit: boolean;
  fromAttack: boolean;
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
 * Order: source passive → target passive → resistance → shields → health → lifesteal → death.
 */
export function dealDamage(world: World, info: DamageInfo): number {
  const { source, target } = info;
  if (!target.alive || info.amount <= 0) return 0;
  source.def.passive?.beforeDamageDealt?.(world, source, info);
  target.def.passive?.beforeDamageTaken?.(world, target, info);

  let amount = info.amount;
  if (info.type !== 'true') {
    const resistance = info.type === 'physical' ? target.stats.armor : target.stats.resist;
    amount *= mitigation(resistance, source.stats.piercePercent, source.stats.pierce);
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
  target.lastDamagedAt = world.time;
  target.lastDamagedBy = source.id;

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
  if (info.fromAttack && source.stats.lifesteal > 0) heal(world, source, dealt * source.stats.lifesteal);
  if (target.health <= 0) killUnit(world, target, source);
  return dealt;
}

export function heal(world: World, target: Unit, amount: number): void {
  if (!target.alive || amount <= 0) return;
  const gained = Math.min(amount, target.stats.health - target.health);
  if (gained <= 0) return;
  target.health += gained;
  world.emit({ type: 'heal', target: target.id, amount: gained });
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
