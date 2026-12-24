import { endTemporaryEffects } from '../core/effects.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { monsterFell } from './camps.ts';
import { giveGold, respawnTime, rewardMinion, rewardTakedown } from './economy.ts';
import { clearActions } from './orders.ts';
import { fall, relight } from './structures.ts';

export function killUnit(world: World, unit: Unit, killer: Unit): void {
  if (!unit.alive) return;
  unit.alive = false;
  unit.health = 0;
  clearActions(unit);
  if (unit.def.kind === 'structure') world.grid.vacate(unit.x, unit.y);
  unit.statuses.length = 0;
  unit.shields.length = 0;
  unit.motion = null;
  unit.lift = 0;
  unit.stealthUntil = 0;
  unit.respawnAt = unit.def.respawn === undefined ? Infinity : world.time + unit.def.respawn;
  world.emit({ type: 'death', unit: unit.id, killer: killer.id, x: unit.x, y: unit.y });
  for (const effect of killer.effects.slice()) effect.def.onKill?.(world, killer, unit, effect);
  if (world.match) settle(world, unit, killer);
  endTemporaryEffects(world, unit);
}

/** What the fall of a unit means for the match. */
function settle(world: World, unit: Unit, killer: Unit): void {
  const match = world.match!;
  const { rules } = match;
  switch (unit.def.kind) {
    case 'champion':
      if (!unit.hero) return;
      unit.respawnAt = world.time + respawnTime(rules, unit.level, world.time);
      if (unit.team !== 2) match.teams[unit.team === 0 ? 1 : 0].kills++;
      rewardTakedown(world, rules, unit, killer);
      return;
    case 'minion':
      rewardMinion(world, rules, unit, killer);
      return;
    case 'monster':
      rewardMinion(world, rules, unit, killer);
      monsterFell(world, match, unit, killer);
      return;
    case 'structure':
      if (world.time > rules.structures.relightUntil) unit.respawnAt = Infinity;
      fall(world, match, unit, killer);
      return;
    case 'ward':
      if (!killer.hero || unit.def.detects) return;
      if (unit.def.worth) {
        // Something that belongs to a champion, not a Lantern.
        giveGold(world, killer, unit.def.worth.gold, unit);
        return;
      }
      killer.hero.lanternsBroken++;
      giveGold(world, killer, rules.lantern.gold, unit);
      return;
  }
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
  if (unit.def.kind !== 'structure') return;
  world.grid.occupy(unit.x, unit.y, unit.def.radius);
  if (world.match) relight(world, world.match, unit);
}
