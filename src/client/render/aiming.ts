import type { Slot } from '../../sim/core/constants.ts';
import { atRank, type UnitDef } from '../../sim/core/defs.ts';
import type { UnitView } from '../../worker/protocol.ts';
import type { Aim } from '../input/controls.ts';
import type { Decals } from './effects/decals.ts';

const RANGE = [0.98, 0.86, 0.6, 0.6] as const;
const AREA = [1, 0.8, 0.42, 0.8] as const;

/** Draws ranges and hit areas on the ground. They use the same numbers as the simulation. */
export function drawAim(
  decals: Decals,
  hero: UnitView,
  def: UnitDef,
  ranks: (slot: Slot) => number,
  aim: Aim,
  preview: Slot | null,
  cursor: { x: number; y: number },
): void {
  const slot = aim?.kind === 'cast' ? aim.slot : aim ? null : preview;
  if (aim?.kind === 'attack') {
    decals.ring(hero.x, hero.y, hero.range + def.radius, RANGE, 0.06, 0.08);
    return;
  }
  const ability = slot ? def.abilities[slot] : undefined;
  if (!ability || !slot) return;
  const { targeting, values } = ability;
  if (targeting.shape === 'self') return;
  const rank = Math.max(1, ranks(slot));
  const range = atRank(values[targeting.range], rank);
  const dx = cursor.x - hero.x;
  const dy = cursor.y - hero.y;
  const length = Math.hypot(dx, dy) || 1;
  if (targeting.shape === 'line') {
    decals.line(hero.x, hero.y, dx / length, dy / length, range, atRank(values[targeting.width], rank), AREA);
    if (range < 20) decals.ring(hero.x, hero.y, range, RANGE, 0.05);
    return;
  }
  const dirX = dx / length;
  const dirY = dy / length;
  if (targeting.shape === 'cone') {
    decals.cone(hero.x, hero.y, dirX, dirY, range, atRank(values[targeting.spread], rank), AREA);
    return;
  }
  const reach = Math.min(length, range);
  const x = hero.x + dirX * reach;
  const y = hero.y + dirY * reach;
  decals.ring(hero.x, hero.y, range, RANGE, 0.05, 0.04);
  if (targeting.shape === 'circle') {
    decals.ring(x, y, atRank(values[targeting.radius], rank), AREA, 0.07, 0.22);
    return;
  }
  // A targeted ability only has a reach. Whom it takes is shown by the light around the unit.
  if (targeting.shape === 'unit') return;
  const width = atRank(values[targeting.width], rank);
  if (targeting.shape === 'gate') {
    decals.box(x, y, dirX, dirY, 0.5, width, AREA);
    return;
  }
  const travel = atRank(values[targeting.reach], rank);
  decals.box(x, y, dirX, dirY, travel * 2, width, AREA);
  for (const side of [1, -1]) {
    const gateX = x + dirX * travel * side;
    const gateY = y + dirY * travel * side;
    decals.box(gateX, gateY, dirX, dirY, 0.5, width, AREA);
  }
}
