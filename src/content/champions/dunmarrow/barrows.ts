import { burst } from '../../../sim/abilities/blocks.ts';
import { addEffect, type EffectDef, findEffect } from '../../../sim/core/effects.ts';
import { hypot } from '../../../sim/core/math.ts';
import type { Unit } from '../../../sim/core/unit.ts';
import type { World } from '../../../sim/core/world.ts';
import { giveShield, heal } from '../../../sim/systems/damage.ts';
import { MAX_LEVEL } from '../../../sim/systems/levels.ts';

const values = {
  most: 5,
  lasts: 240,
  /** Raising one gives back a share of his health and some mana. */
  heal: 0.06,
  mana: 25,
  /** How close enemies have to come, and for how long, until it caves in. */
  tread: 1.7,
  seconds: 1.2,
  /** Distance to the middle of the camp, so that the monsters have room when they return. */
  beside: 3.4,
  apexShield: 60,
  apexPerLevel: 8,
  apexTime: 4,
  apexPause: 60,
};

const BARROW = 'dunmarrow.barrow';

/** All barrows he has standing, the oldest one first. */
export function barrowsOf(world: World, unit: Unit): Unit[] {
  return world.units.filter(({ alive, owner, def }) => alive && owner === unit.id && def.id === BARROW);
}

/** Buries what fell here. The oldest barrow makes room when there are too many. */
export function raise(world: World, unit: Unit, x: number, y: number): Unit {
  const own = barrowsOf(world, unit);
  if (own.length >= values.most) world.dismiss(own[0]);
  const spot = { x, y };
  world.grid.nearestWalkable(x, y, 0.9, spot);
  const placed = world.spawn({ def: BARROW, team: unit.team, ...spot });
  placed.owner = unit.id;
  placed.guarded = true;
  placed.expiresAt = world.time + values.lasts;
  heal(world, unit, unit.stats.health * values.heal);
  unit.mana = Math.min(unit.stats.mana, unit.mana + values.mana);
  burst(world, unit, 'dunmarrow.raise', 1.6, placed);
  return placed;
}

/** A gift out of the grave. Everybody gets one a minute, wherever it was. */
const gift: EffectDef = { id: 'dunmarrow.gift', values: {} };

/** Whatever he clears and whoever falls near him is buried. Barrows feed his other abilities. */
export const barrows: EffectDef = {
  id: 'dunmarrow.barrows',
  values,
  onCamp(world, unit, x, y) {
    // On the side of the camp that faces home, away from where the monsters come back.
    const home = unit.spawn;
    const gap = hypot(home.x - x, home.y - y) || 1;
    raise(world, unit, x + ((home.x - x) / gap) * values.beside, y + ((home.y - y) / gap) * values.beside);
  },
  onTakedown(world, unit, victim) {
    if (victim.def.kind === 'champion') raise(world, unit, victim.x, victim.y);
  },
  onTick(world, unit) {
    if ((world.tick + unit.id) % 6 !== 0) return;
    unit.memory.gauge = barrowsOf(world, unit).length / values.most;
  },
};

/** The mound itself feels who steps on it, even while its king lies in one of his own. */
export const mound: EffectDef = {
  id: 'dunmarrow.mound',
  values,
  onTick(world, barrow) {
    if ((world.tick + barrow.id) % 6 !== 0) return;
    const king = world.unit(barrow.owner);
    let trodden = false;
    for (const other of world.units) {
      if (!other.alive || other.def.kind !== 'champion' || other.def.decoy) continue;
      if (hypot(other.x - barrow.x, other.y - barrow.y) > values.tread + other.def.radius) continue;
      if (other.team !== barrow.team) trodden = true;
      else if (king && king.level >= MAX_LEVEL && other !== king && !findEffect(other, gift.id)) {
        addEffect(world, other, gift, { duration: values.apexPause, source: king });
        const amount = values.apexShield + values.apexPerLevel * king.level;
        giveShield(world, other, amount, values.apexTime, king);
        burst(world, king, 'dunmarrow.gift', 1.2, other);
      }
    }
    barrow.memory.trodden = trodden ? (barrow.memory.trodden ?? 0) + 0.1 : 0;
    // Its bar shows how long it will stand under those feet.
    barrow.health = barrow.stats.health * Math.max(0.01, 1 - barrow.memory.trodden / values.seconds);
    if (barrow.memory.trodden < values.seconds) return;
    burst(world, king ?? barrow, 'dunmarrow.cave_in', 1.6, barrow);
    world.dismiss(barrow);
  },
};
