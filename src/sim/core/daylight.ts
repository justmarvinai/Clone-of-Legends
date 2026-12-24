/** Where day turns into dusk. Rules and picture use the same line. */

/** Distance of the outer lanes from the middle. */
const OUTER = 62;

/** Wavy border at a height of the map. `fronts` says how far it is pushed in each lane, from north to south. */
export function borderAt(fronts: readonly number[], y: number): number {
  const t = Math.max(-1, Math.min(1, y / OUTER));
  const share = t * t * (3 - 2 * Math.abs(t));
  const side = t > 0 ? fronts[0] : fronts[2];
  return fronts[1] + (side - fronts[1]) * share + Math.sin(y * 0.085) * 4.2 + Math.sin(y * 0.21) * 1.8;
}
