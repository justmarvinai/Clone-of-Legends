import { abilityDamage, burst, enemiesInCircle } from '../../../sim/abilities/blocks.ts';
import type { EffectDef } from '../../../sim/core/effects.ts';
import { hypot } from '../../../sim/core/math.ts';
import { setMod, type Unit } from '../../../sim/core/unit.ts';
import type { World } from '../../../sim/core/world.ts';
import { MAX_LEVEL } from '../../../sim/systems/levels.ts';
import { applyStatus } from '../../../sim/systems/status.ts';

/** `Unit.stance` of Brannoch. */
export const STANCE = { none: 0, brace: 1, charge: 2 } as const;

const values = {
  every: 3,
  radius: 3.6,
  damage: 30,
  perLevel: 10,
  healthShare: 0.03,
  apexSlow: 0.3,
  apexSlowTime: 1.25,
};

/** Every third ability that hits somebody rings the bell. At level 16 (Apex) the ring slows. */
export const toll: EffectDef = {
  id: 'brannoch.toll',
  values,
  onTick(world, unit) {
    // Also cleans up when a fall ended the brace.
    const over = unit.stance !== STANCE.brace || world.time >= unit.memory.braceUntil;
    if (over && unit.mods.has('brace')) endBrace(unit);
  },
  beforeDamageTaken(_world, unit, info) {
    if (unit.stance !== STANCE.brace) return;
    const dx = info.source.x - unit.x;
    const dy = info.source.y - unit.y;
    const gap = hypot(dx, dy) || 1;
    // The door covers everything in front of his shoulders.
    if ((dx * Math.cos(unit.facing) + dy * Math.sin(unit.facing)) / gap < 0.2) return;
    const kept = info.amount * unit.memory.braceShare;
    info.amount -= kept;
    unit.memory.stored = Math.min(unit.memory.braceCap, unit.memory.stored + kept);
  },
};

export function endBrace(unit: Unit): void {
  if (unit.stance === STANCE.brace) unit.stance = STANCE.none;
  unit.facingLocked = false;
  setMod(unit, 'brace', null);
  for (let i = unit.statuses.length - 1; i >= 0; i--) {
    if (unit.statuses[i].kind === 'disarm' && unit.statuses[i].source === unit.id) unit.statuses.splice(i, 1);
  }
}

/** Counts an ability that hit at least one enemy. */
export function countToll(world: World, unit: Unit): void {
  const count = (unit.memory.toll ?? 0) + 1;
  unit.memory.toll = count % values.every;
  unit.memory.gauge = unit.memory.toll / values.every;
  if (count < values.every) return;
  burst(world, unit, 'brannoch.toll', values.radius);
  const amount = values.damage + values.perLevel * (unit.level - 1) + values.healthShare * unit.stats.health;
  for (const target of enemiesInCircle(world, unit, unit.x, unit.y, values.radius)) {
    const gap = hypot(target.x - unit.x, target.y - unit.y) || 1;
    abilityDamage(world, unit, target, {
      amount,
      type: 'magic',
      visual: 'brannoch.toll',
      area: true,
      dirX: (target.x - unit.x) / gap,
      dirY: (target.y - unit.y) / gap,
    });
    if (unit.level >= MAX_LEVEL)
      applyStatus(world, target, 'slow', values.apexSlowTime, unit, values.apexSlow);
  }
}
