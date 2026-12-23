import type { Slot } from '../core/constants.ts';
import type { AbilityState, Unit } from '../core/unit.ts';

export const MAX_LEVEL = 16;
/** Levels at which the ultimate gains a rank. */
export const ULTIMATE_LEVELS = [6, 10, 14];
/** Order in which skill points are spent for units that do not choose themselves. */
const PRIORITY: readonly Slot[] = ['Q', 'E', 'W'];

const isBasic = (slot: Slot) => PRIORITY.includes(slot);

/** Highest rank an ability may have at a level. */
export function rankCap({ slot, def }: AbilityState, level: number): number {
  if (slot === 'R') return Math.min(def.maxRank, ULTIMATE_LEVELS.filter((from) => level >= from).length);
  return isBasic(slot) ? Math.min(def.maxRank, Math.ceil(level / 2)) : 0;
}

export function canLearn(unit: Unit, ability: AbilityState): boolean {
  return (unit.hero?.points ?? 0) > 0 && ability.rank < rankCap(ability, unit.level);
}

/** Talismans, items and the abilities of monsters are always there. */
export function learnFixed(unit: Unit): void {
  for (const ability of unit.abilities) {
    if (ability.def.maxRank === 1) ability.rank = 1;
  }
}

/** Spends all skill points in the usual order: ultimate when possible, then Q, E, W. */
export function assignRanks(unit: Unit): void {
  for (const ability of unit.abilities) ability.rank = ability.def.maxRank === 1 ? 1 : 0;
  for (let level = 1; level <= unit.level; level++) {
    const next = pickNext(unit, level);
    if (next) next.rank++;
  }
}

/** One rank everywhere first, then the most important ability as far as it goes. */
export function pickNext(unit: Unit, level: number): AbilityState | undefined {
  const open = unit.abilities.filter((ability) => ability.rank < rankCap(ability, level));
  const weight = ({ slot, rank }: AbilityState) =>
    slot === 'R' ? -1 : (rank > 0 ? 10 : 0) + PRIORITY.indexOf(slot);
  return open.sort((a, b) => weight(a) - weight(b))[0];
}
