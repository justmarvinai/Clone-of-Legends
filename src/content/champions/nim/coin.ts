import { burst, effectDamage } from '../../../sim/abilities/blocks.ts';
import { type EffectDef, findEffect } from '../../../sim/core/effects.ts';
import { setMark } from '../../../sim/core/marks.ts';
import type { Unit } from '../../../sim/core/unit.ts';
import { heal } from '../../../sim/systems/damage.ts';
import { MAX_LEVEL } from '../../../sim/systems/levels.ts';

const values = {
  damage: 18,
  perLevel: 6,
  power: 0.2,
  /** Share of the same amount that tails gives back as health. */
  heals: 0.6,
  /** Seconds until an unpaid flip is forgotten. */
  waits: 6,
};

/** What the coin shows. Both at once only during the ultimate. */
export const FACE = { heads: 1, tails: 2, both: 3 } as const;
export type Face = 1 | 2 | 3;

export const DOUBLE = 'nim.double';

export function faceOf(unit: Unit): Face {
  if (findEffect(unit, DOUBLE)) return FACE.both;
  return unit.memory.tails ? FACE.tails : FACE.heads;
}

/** Name of an effect for the face it was cast with, so that everybody can read it. */
export const named = (visual: string, face: Face): string =>
  `${visual}_${face === FACE.heads ? 'heads' : face === FACE.tails ? 'tails' : 'both'}`;

/** The coin flips after every cast, and the next attack pays out by the new face. */
export const bothSides: EffectDef = {
  id: 'nim.both_sides',
  values,
  onCast(world, unit, { slot }, { state }) {
    if (slot !== 'Q' && slot !== 'W' && slot !== 'E') return;
    if (state.held) state.held = 0;
    else unit.memory.tails = unit.memory.tails ? 0 : 1;
    state.until = world.time + values.waits;
    burst(world, unit, 'nim.flip', 1);
  },
  onAttackHit(world, unit, target, { state }) {
    if (target.def.kind === 'ward') return;
    if (unit.level >= MAX_LEVEL && target.def.kind === 'champion') state.held = 1;
    if (!(state.until > world.time)) return;
    state.until = 0;
    const face = faceOf(unit);
    const amount = values.damage + values.perLevel * (unit.level - 1) + values.power * unit.stats.power;
    if (face !== FACE.tails) effectDamage(world, unit, target, { amount, type: 'magic', visual: 'nim.pays' });
    if (face !== FACE.heads) heal(world, unit, amount * values.heals, unit);
  },
  onTick(_world, unit) {
    setMark(unit, 'coin', faceOf(unit));
  },
};
