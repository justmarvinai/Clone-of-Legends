import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { clearActions } from './orders.ts';

export function killUnit(world: World, unit: Unit, killer: Unit): void {
  if (!unit.alive) return;
  unit.alive = false;
  unit.health = 0;
  clearActions(unit);
  unit.statuses.length = 0;
  unit.shields.length = 0;
  unit.motion = null;
  unit.lift = 0;
  unit.respawnAt = unit.def.respawn === undefined ? Infinity : world.time + unit.def.respawn;
  world.emit({ type: 'death', unit: unit.id, killer: killer.id, x: unit.x, y: unit.y });
  killer.def.passive?.onTakedown?.(world, killer, unit);
}

export function reviveUnit(world: World, unit: Unit): void {
  unit.alive = true;
  unit.respawnAt = 0;
  unit.x = unit.spawn.x;
  unit.y = unit.spawn.y;
  unit.facing = unit.spawn.facing ?? 0;
  unit.health = unit.stats.health;
  unit.mana = unit.stats.mana;
  unit.stillTime = 0;
  unit.attackReadyAt = world.time;
  unit.lastDamagedAt = -1e9;
  unit.memory = {};
  world.emit({ type: 'spawn', unit: unit.id });
}
