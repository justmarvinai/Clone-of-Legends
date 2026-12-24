import type { Command } from '../core/commands.ts';
import { hypot } from '../core/math.ts';
import { LARGEST } from '../core/neighbours.ts';
import { isEnemy, type Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { interruptCast, requestCast } from './casting.ts';
import { applyHeroCommand } from './heroes.ts';
import { canMove } from './status.ts';
import { canSee } from './vision.ts';

const around: Unit[] = [];
/** Seconds until a champion can show off again. */
const TAUNT_PAUSE = 3;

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
  unit.strafing = false;
  unit.stance = 0;
}

export function cancelAttack(world: World, unit: Unit): void {
  if (unit.attackHitsAt === 0) return;
  unit.attackHitsAt = 0;
  world.emit({ type: 'attackCancel', unit: unit.id });
}

export function applyCommand(world: World, unit: Unit, command: Command): void {
  if (unit.hero && applyHeroCommand(world, unit, unit.hero, command)) return;
  if (!unit.alive) return;
  // A channel ends as soon as the unit wants to do anything else.
  if (unit.cast?.ability.def.channel) interruptCast(world, unit);
  if (command.type === 'cast') {
    requestCast(world, unit, command.slot, command.x, command.y, command.target ?? 0);
    return;
  }
  // Orders given during a cast wait for its end. The latest one wins.
  if (unit.cast) {
    unit.buffered = command;
    return;
  }
  switch (command.type) {
    case 'move':
      if (!unit.strafing) {
        cancelAttack(world, unit);
        unit.target = 0;
      }
      unit.order = 'move';
      setGoal(unit, command.x, command.y);
      break;
    case 'attack': {
      const target = world.unit(command.target);
      if (!target?.alive || target.guarded || !isEnemy(unit, target) || !canSee(world, unit.team, target))
        return;
      if (unit.target !== target.id) cancelAttack(world, unit);
      unit.championsOnly = false;
      unit.order = 'attack';
      unit.target = target.id;
      unit.repathAt = 0;
      break;
    }
    case 'attackMove': {
      unit.championsOnly = command.champions === true;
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
      stand(world, unit, command.type === 'stop' ? 'idle' : 'hold');
      break;
    case 'taunt':
      if (!canMove(unit) || world.time < (unit.memory.tauntAt ?? 0)) return;
      unit.memory.tauntAt = world.time + TAUNT_PAUSE;
      stand(world, unit, 'hold');
      world.emit({ type: 'taunt', unit: unit.id });
      break;
  }
}

function stand(world: World, unit: Unit, order: 'idle' | 'hold'): void {
  cancelAttack(world, unit);
  unit.order = order;
  unit.target = 0;
  unit.walking = false;
  unit.path.length = 0;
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
/** Resting monsters are left alone unless the click was this close to them. */
const DISTURB_RADIUS = 5;

/**
 * Attack-move target: the enemy at the click when there is one, otherwise the closest enemy.
 * Without a click position the closest enemy counts.
 */
export function pickTarget(world: World, unit: Unit, clickX?: number, clickY?: number): Unit | null {
  const reach = unit.stats.range + unit.def.radius + NOTICE;
  let best: Unit | null = null;
  let bestScore = Infinity;
  for (const other of world.neighbours.near(unit.x, unit.y, reach + LARGEST, around)) {
    if (other.guarded || !isEnemy(unit, other)) continue;
    if (unit.championsOnly && other.def.kind !== 'champion') continue;
    const near = hypot(other.x - unit.x, other.y - unit.y);
    if (near > reach + other.def.radius || !canSee(world, unit.team, other)) continue;
    let score = near;
    let fromClick = Infinity;
    if (clickX !== undefined && clickY !== undefined) {
      fromClick = hypot(other.x - clickX, other.y - clickY) - other.def.radius;
      if (fromClick <= CLICK_RADIUS) score = fromClick - 1000;
    }
    if (other.def.kind === 'ward' && fromClick > CLICK_RADIUS) continue;
    if (other.def.kind === 'monster' && other.team === 2 && !other.memory.awake && fromClick > DISTURB_RADIUS)
      continue;
    if (score < bestScore) {
      bestScore = score;
      best = other;
    }
  }
  return best;
}
