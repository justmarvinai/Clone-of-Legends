import { abilityDamage, burst, enemiesInCircle } from '../../../sim/abilities/blocks.ts';
import { addEffect, type EffectDef } from '../../../sim/core/effects.ts';
import { setMark } from '../../../sim/core/marks.ts';
import { hypot } from '../../../sim/core/math.ts';
import { setMod, type Unit } from '../../../sim/core/unit.ts';
import type { World } from '../../../sim/core/world.ts';
import { inAttackRange } from '../../../sim/systems/combat.ts';
import { faceOf } from './coin.ts';

const values = {
  /** Blows on it count this many times. */
  frail: 2.5,
};

export interface Trick {
  lasts: number;
  radius: number;
  damage: number;
}

/** Walks on as Nim did, or stands and tosses coins that hurt nobody. */
export const pretend: EffectDef = {
  id: 'nim.pretend',
  values,
  beforeDamageTaken(_world, _unit, info) {
    info.amount *= values.frail;
  },
  beforeDamageDealt(_world, _unit, info) {
    info.amount = 0;
  },
  onTick(world, unit) {
    if ((world.tick + unit.id) % 12 !== 0 || world.time < unit.bornAt + 0.4 || unit.order === 'attack')
      return;
    const target = world.units.find(
      ({ alive, team, def }, i) =>
        alive && team !== unit.team && def.kind !== 'ward' && inAttackRange(unit, world.units[i]),
    );
    if (target) world.issue(unit.id, { type: 'attack', target: target.id });
  },
};

/** A purse full of coins that bursts when the double is found out or its time is over. */
const purse: EffectDef = {
  id: 'nim.purse',
  values: {},
  onEnd(world, unit, { source, state }) {
    if (unit.alive) world.dismiss(unit);
    const { x, y } = unit;
    const { radius, damage: amount } = state;
    const owner = world.unit(source);
    if (!owner) return;
    burst(world, owner, 'nim.purse', radius, { x, y });
    for (const target of enemiesInCircle(world, owner, x, y, radius)) {
      const gap = hypot(target.x - x, target.y - y) || 1;
      const [dirX, dirY] = [(target.x - x) / gap, (target.y - y) / gap];
      const hit = { type: 'magic', visual: 'nim.purse', area: true, dirX, dirY } as const;
      abilityDamage(world, owner, target, { ...hit, amount });
    }
  },
};

/** Puts the double where he stands and sends it on his way. */
export function leaveDecoy(world: World, unit: Unit, trick: Trick): Unit {
  const { x, y, facing, team, level } = unit;
  const double = world.spawn({ def: 'nim.decoy', team, x, y, facing });
  double.owner = unit.id;
  double.guise = unit.defIndex;
  double.level = level;
  setMod(double, 'copy', {
    flat: {
      health: unit.stats.health - 1,
      mana: unit.stats.mana,
      moveSpeed: unit.stats.moveSpeed,
      attackSpeed: unit.stats.attackSpeed - double.def.base.attackSpeed,
    },
  });
  double.health = unit.health;
  double.mana = unit.mana;
  setMark(double, 'coin', faceOf(unit));
  const { state } = addEffect(world, double, purse, { duration: trick.lasts, source: unit });
  Object.assign(state, { radius: trick.radius, damage: trick.damage });
  // It goes where he wanted to go. If he stood, it takes a few steps ahead.
  const goalX = unit.walking ? unit.goalX : x + Math.cos(facing) * 4;
  const goalY = unit.walking ? unit.goalY : y + Math.sin(facing) * 4;
  world.issue(double.id, { type: 'move', x: goalX, y: goalY });
  return double;
}
