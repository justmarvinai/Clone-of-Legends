/** Who would win? A rough estimate from things everybody can see: health, level, items. */
import type { Unit } from '../sim/core/unit.ts';

/** Damage per second somebody does in a fight, abilities included. */
export function danger(unit: Unit): number {
  const { attack, attackSpeed, crit, power } = unit.stats;
  const swings = attack * attackSpeed * (1 + crit * 0.75);
  if (unit.def.kind !== 'champion') return swings;
  return swings * 0.8 + power * 0.5 + 22 + unit.level * 9;
}

/** How much raw damage it takes before somebody falls. */
export function sturdiness(unit: Unit): number {
  const { armor, resist } = unit.stats;
  let shield = 0;
  for (const { amount } of unit.shields) shield += amount;
  return (unit.health + shield) * (1 + (armor + resist) / 200);
}

/** Strength of a group: twice the people are four times as strong, as in real fights. */
export function strengthOfGroup(units: readonly Unit[], extraDanger = 0): number {
  let harm = extraDanger;
  let body = 0;
  for (const unit of units) {
    harm += danger(unit);
    body += sturdiness(unit);
  }
  return harm * body;
}

/** From 0 (hopeless) to 1 (certain). One half is an even fight. */
export function chances(own: readonly Unit[], foes: readonly Unit[], ownExtra = 0, foeExtra = 0): number {
  if (foes.length === 0) return 1;
  const us = Math.sqrt(strengthOfGroup(own, ownExtra));
  const them = Math.sqrt(strengthOfGroup(foes, foeExtra));
  return us / Math.max(1, us + them);
}

/** Damage of one attack after armor. */
export function attackDamage(unit: Unit, target: Unit): number {
  const armor = Math.max(0, target.stats.armor * (1 - unit.stats.piercePercent) - unit.stats.pierce);
  return (unit.stats.attack * 100) / (100 + armor);
}
