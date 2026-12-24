import { burst, effectDamage, enemiesInCircle } from '../../../sim/abilities/blocks.ts';
import { addEffect, type EffectDef, findEffect, removeEffect } from '../../../sim/core/effects.ts';
import { setMark } from '../../../sim/core/marks.ts';
import type { Unit } from '../../../sim/core/unit.ts';
import type { World } from '../../../sim/core/world.ts';
import { MAX_LEVEL } from '../../../sim/systems/levels.ts';

const values = {
  marks: 3,
  lasts: 6,
  damage: 40,
  perLevel: 9,
  power: 0.25,
  apexSpread: 4.5,
  /** Seconds after which a word is forgotten. */
  memory: 12,
};

/** Words of her sentence, as they are kept in the marks: 1 Stroke, 2 Full Stop, 3 Strikethrough. */
export type Word = 1 | 2 | 3;
const WORDS: Partial<Record<string, Word>> = { Q: 1, W: 2, E: 3 };

const ink: EffectDef = {
  id: 'vespera.ink',
  badge: 'bad',
  values: {},
  maxStacks: values.marks,
  onTick: (_world, unit, { stacks }) => setMark(unit, 'ink', stacks),
  onEnd: (_world, unit) => setMark(unit, 'ink', 0),
};

/** Writes on an enemy. The third mark goes off. */
export function annotate(world: World, unit: Unit, target: Unit, spread = true): void {
  if (!target.alive) return;
  const { stacks } = addEffect(world, target, ink, { duration: values.lasts, source: unit });
  if (stacks < values.marks) return;
  removeEffect(world, target, ink.id);
  burst(world, unit, 'vespera.period', 1.6, target);
  const amount = values.damage + values.perLevel * (unit.level - 1) + values.power * unit.stats.power;
  effectDamage(world, unit, target, { amount, type: 'magic', visual: 'vespera.period' });
  if (!spread || unit.level < MAX_LEVEL) return;
  for (const other of enemiesInCircle(world, unit, target.x, target.y, values.apexSpread)) {
    if (other !== target) annotate(world, unit, other, false);
  }
}

/** Keeps the last three words for the ultimate. Everybody can read them above her. */
export const annotated: EffectDef = {
  id: 'vespera.annotated',
  values,
  onCast(world, unit, { slot }, { state }) {
    const word = WORDS[slot];
    if (!word) return;
    state.first = state.second ?? 0;
    state.second = state.third ?? 0;
    state.third = word;
    state.until = world.time + values.memory;
    show(unit, state);
  },
  onTick(world, unit, { state }) {
    if (!state.until || (world.time < state.until && unit.alive)) return;
    state.first = state.second = state.third = state.until = 0;
    show(unit, state);
  },
};

function show(unit: Unit, state: Record<string, number>): void {
  setMark(unit, 'first', state.first);
  setMark(unit, 'second', state.second);
  setMark(unit, 'third', state.third);
}

/** The sentence so far, the oldest word first. */
export function sentenceOf(unit: Unit): Word[] {
  const state = findEffect(unit, 'passive')?.state ?? {};
  return [state.first, state.second, state.third].filter((word) => word > 0) as Word[];
}
