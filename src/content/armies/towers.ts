import { emptyStats, type UnitDef } from '../../sim/core/defs.ts';
import type { Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';
import { inAttackRange } from '../../sim/systems/combat.ts';
import { canSee } from '../../sim/systems/vision.ts';

/** A champion who hurts an allied champion this recently draws the fire of the tower. */
const OUTRAGE = 1.5;

function guard(world: World, unit: Unit): void {
  if (world.time - unit.lastDamagedAt > 3) {
    unit.health = Math.min(unit.stats.health, unit.health + unit.stats.health * 0.01);
  }
  const offender = findOffender(world, unit);
  if (offender) {
    if (unit.target !== offender.id) world.issue(unit.id, { type: 'attack', target: offender.id });
    return;
  }
  const current = unit.target ? world.unit(unit.target) : undefined;
  if (current?.alive && inAttackRange(unit, current)) return;
  let best: Unit | null = null;
  let bestScore = Infinity;
  for (const other of world.units) {
    if (!isTarget(world, unit, other)) continue;
    const gap = Math.hypot(other.x - unit.x, other.y - unit.y);
    // Minions first, champions only when nobody else is there.
    const score = gap + (other.def.kind === 'champion' ? 100 : 0);
    if (score < bestScore) {
      best = other;
      bestScore = score;
    }
  }
  if (best) world.issue(unit.id, { type: 'attack', target: best.id });
  else if (unit.order !== 'hold') world.issue(unit.id, { type: 'hold' });
}

function isTarget(world: World, unit: Unit, other: Unit): boolean {
  return (
    other.alive &&
    other.team !== unit.team &&
    other.def.kind !== 'training' &&
    inAttackRange(unit, other) &&
    canSee(world, unit.team, other)
  );
}

function findOffender(world: World, unit: Unit): Unit | null {
  for (const ally of world.units) {
    if (ally.team !== unit.team || ally.def.kind !== 'champion' || !ally.alive) continue;
    if (world.time - ally.lastDamagedAt > OUTRAGE || !inAttackRange(unit, ally, 1)) continue;
    const attacker = world.unit(ally.lastDamagedBy);
    if (attacker?.def.kind === 'champion' && isTarget(world, unit, attacker)) return attacker;
  }
  return null;
}

/** Undying until M3 brings the fall of towers and what follows from it. */
function tower(side: 'dawn' | 'dusk'): UnitDef {
  return {
    id: `tower.${side}`,
    look: `tower_${side}`,
    kind: 'structure',
    radius: 1.55,
    height: 8.4,
    base: {
      ...emptyStats(),
      health: 3200,
      armor: 45,
      resist: 45,
      attack: 150,
      attackSpeed: 0.83,
      range: 7.5,
    },
    growth: {},
    attack: { windup: 0.25, projectileSpeed: 20, visual: `tower.${side}` },
    abilities: {},
    anchored: true,
    undying: true,
    think: guard,
  };
}

export const towers: readonly UnitDef[] = [tower('dawn'), tower('dusk')];
