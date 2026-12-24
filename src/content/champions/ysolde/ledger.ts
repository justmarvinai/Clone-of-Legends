import { burst } from '../../../sim/abilities/blocks.ts';
import { type Effect, type EffectDef, findEffect } from '../../../sim/core/effects.ts';
import { setMark } from '../../../sim/core/marks.ts';
import type { Unit } from '../../../sim/core/unit.ts';
import type { World } from '../../../sim/core/world.ts';
import { heal } from '../../../sim/systems/damage.ts';
import { MAX_LEVEL } from '../../../sim/systems/levels.ts';

/** Damage that Escrow lets her pay later. It opens no new debts. */
export const PAYMENT = 'ysolde.payment';

const values = {
  share: 0.45,
  lasts: 8,
  cap: 80,
  capPerLevel: 26,
  collect: 0.45,
  least: 15,
  apexHeal: 0.35,
};

/**
 * What champions do to her is written down. Every hit of hers on them collects a part of it.
 * `state[id]` is what that champion owes, `state.until<id>` when it lapses, `state.most<id>` what it was before her hits.
 */
export const ledger: EffectDef = {
  id: 'ysolde.ledger',
  values,
  afterDamageTaken(world, unit, { source, visual }, dealt, { state }) {
    if (source.def.kind !== 'champion' || source.team === unit.team || visual === PAYMENT) return;
    addDebt(world, unit, state, source, dealt * values.share);
  },
  beforeDamageDealt(world, unit, info, { state }) {
    const { target, cause } = info;
    if (cause === 'effect' || !(state[target.id] > 0)) return;
    const taken = Math.min(state[target.id], values.least + state[target.id] * values.collect);
    state[target.id] -= taken;
    showDebt(unit, state, target);
    info.amount += taken * (isForeclosed(unit, target) ? 2 : 1);
    burst(world, unit, 'ysolde.collect', 0.8, target);
    if (unit.level >= MAX_LEVEL) heal(world, unit, taken * values.apexHeal);
  },
  onTick(world, unit, { state }) {
    if ((world.tick + unit.id) % 10 !== 0) return;
    for (const foe of world.units) {
      if (!(state[foe.id] > 0)) continue;
      // Nobody owes anything beyond the grave, and debts lapse unless they are foreclosed.
      if (!foe.alive) state[foe.id] = 0;
      else if (isForeclosed(unit, foe)) state[`until${foe.id}`] = world.time + values.lasts;
      else if (world.time > state[`until${foe.id}`]) state[foe.id] = 0;
      else continue;
      showDebt(unit, state, foe);
    }
  },
};

const capOf = (unit: Unit) => values.cap + values.capPerLevel * (unit.level - 1);

export function isForeclosed(unit: Unit, target: Unit): boolean {
  return findEffect(target, 'ysolde.foreclosure')?.source === unit.id;
}

/** Share of the highest possible debt, 0 to 1. */
export function debtShare(unit: Unit, target: Unit): number {
  return (findEffect(unit, 'passive')?.state[target.id] ?? 0) / capOf(unit);
}

/** The same before her latest hits collected a part of it. */
export function writtenShare(world: World, unit: Unit, target: Unit): number {
  const state = findEffect(unit, 'passive')?.state;
  if (!state || !(state[`until${target.id}`] > world.time)) return 0;
  return state[`most${target.id}`] / capOf(unit);
}

export function addDebt(
  world: World,
  unit: Unit,
  state: Effect['state'],
  debtor: Unit,
  amount: number,
): void {
  state[debtor.id] = Math.min(capOf(unit), (state[debtor.id] ?? 0) + amount);
  state[`most${debtor.id}`] = state[debtor.id];
  state[`until${debtor.id}`] = world.time + values.lasts;
  showDebt(unit, state, debtor);
}

function showDebt(unit: Unit, state: Effect['state'], debtor: Unit): void {
  const owed = state[debtor.id];
  setMark(debtor, 'debt', owed > 1 ? Math.min(3, 1 + Math.floor((owed / capOf(unit)) * 3)) : 0);
}
