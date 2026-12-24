/**
 * Signs that abilities leave on a unit for everybody to see, such as open debts or writing.
 * They live in one number, so that a snapshot carries all of them at once.
 */
import type { Unit } from './unit.ts';

/** First bit and number of bits. */
const PLACES = {
  /** Ysolde: how much somebody owes her, 0 to 3. */
  debt: [0, 2],
  /** Vespera: strokes on an enemy, 0 to 2. */
  ink: [2, 2],
  /** Kessrith: wounded, and glowing for the hound. */
  glow: [4, 1],
  /** Vespera herself: her last three words, 0 for none. The oldest one first. */
  first: [5, 2],
  second: [7, 2],
  third: [9, 2],
  /** Nim: the face of the coin. 1 heads, 2 tails, 3 both at once. */
  coin: [11, 2],
  /** Bastian, or the friend they stand around: number of stone sheep. */
  flock: [13, 3],
  /** Okko: glowing rivets in the armor of an enemy. */
  rivets: [16, 3],
} as const;

export type MarkName = keyof typeof PLACES;

export function setMark(unit: Unit, name: MarkName, value: number): void {
  const [bit, size] = PLACES[name];
  const mask = ((1 << size) - 1) << bit;
  unit.marks = (unit.marks & ~mask) | ((value << bit) & mask);
}

export function readMark(marks: number, name: MarkName): number {
  const [bit, size] = PLACES[name];
  return (marks >> bit) & ((1 << size) - 1);
}
