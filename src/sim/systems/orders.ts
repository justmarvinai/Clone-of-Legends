import type { Command } from '../core/commands.ts';
import { isEnemy, type Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { requestCast } from './casting.ts';
import { canSee } from './vision.ts';

export function clearActions(unit: Unit): void {
  unit.order = 'idle';
  unit.target = 0;
  unit.walking = false;
  unit.path.length = 0;
  unit.attackHitsAt = 0;
  unit.cast = null;
  unit.buffered = null;
  unit.queuedCast = null;
  unit.facingLocked = false;
  unit.stance = 0;
}

export function cancelAttack(world: World, unit: Unit): void {
  if (unit.attackHitsAt === 0) return;
  unit.attackHitsAt = 0;
  world.emit({ type: 'attackCancel', unit: unit.id });
}

export function applyCommand(world: World, unit: Unit, command: Command): void {
  if (!unit.alive) return;
  if (command.type === 'cast') {
    requestCast(world, unit, command.slot, command.x, command.y);
    return;
  }
  // Orders given during a cast wait for its end. The latest one wins.
  if (unit.cast) {
    unit.buffered = command;
    return;
  }
  switch (command.type) {
    case 'move':
      cancelAttack(world, unit);
      unit.order = 'move';
      unit.target = 0;
      setGoal(unit, command.x, command.y);
      break;
    case 'attack': {
      const target = world.unit(command.target);
      if (!target?.alive || !isEnemy(unit, target) || !canSee(world, unit.team, target)) return;
      if (unit.target !== target.id) cancelAttack(world, unit);
      unit.order = 'attack';
      unit.target = target.id;
      unit.repathAt = 0;
      break;
    }
    case 'attackMove': {
      const target = pickTarget(world, unit, command.x, command.y);
      // Repeated clicks must not restart a running wind-up on the same target.
      if (!target || target.id !== unit.target) cancelAttack(world, unit);
      unit.order = 'attackMove';
      unit.orderX = command.x;
      unit.orderY = command.y;
      unit.target = target?.id ?? 0;
      unit.repathAt = 0;
      break;
    }
    case 'stop':
    case 'hold':
      cancelAttack(world, unit);
      unit.order = command.type === 'stop' ? 'idle' : 'hold';
      unit.target = 0;
      unit.walking = false;
      unit.path.length = 0;
      break;
  }
}

function setGoal(unit: Unit, x: number, y: number): void {
  unit.orderX = x;
  unit.orderY = y;
  unit.walking = true;
  unit.repathAt = 0;
  unit.stuckTime = 0;
}

/** How far beyond its range a unit notices enemies while attack-moving. */
const NOTICE = 3;
/** Clicking this close to an enemy means that enemy. */
const CLICK_RADIUS = 2;

/**
 * Attack-move target: the enemy at the click when there is one, otherwise the closest enemy.
 * Without a click position the closest enemy counts.
 */
export function pickTarget(world: World, unit: Unit, clickX?: number, clickY?: number): Unit | null {
  const reach = unit.stats.range + unit.def.radius + NOTICE;
  let best: Unit | null = null;
  let bestScore = Infinity;
  for (const other of world.units) {
    if (!other.alive || !isEnemy(unit, other)) continue;
    const near = Math.hypot(other.x - unit.x, other.y - unit.y);
    if (near > reach + other.def.radius || !canSee(world, unit.team, other)) continue;
    let score = near;
    if (clickX !== undefined && clickY !== undefined) {
      const fromClick = Math.hypot(other.x - clickX, other.y - clickY);
      if (fromClick <= CLICK_RADIUS + other.def.radius) score = fromClick - 1000;
    }
    if (score < bestScore) {
      bestScore = score;
      best = other;
    }
  }
  return best;
}
