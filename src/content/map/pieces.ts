import type { Obstacle, Scenery } from '../../sim/core/mapdef.ts';
import footprints from './footprints.json' with { type: 'json' };

const outlines: Record<string, readonly number[]> = footprints;

/** The outline of a piece where it stands. The forge writes it next to the model, so both always match. */
export function outlineOf({ piece, x, y, turn, scale }: Scenery): number[] {
  const outline = outlines[piece];
  if (!outline) throw new Error(`No footprint for ${piece}`);
  const cos = Math.cos(turn) * scale;
  const sin = Math.sin(turn) * scale;
  const points: number[] = [];
  for (let i = 0; i < outline.length; i += 2) {
    points.push(x + outline[i] * cos - outline[i + 1] * sin, y + outline[i] * sin + outline[i + 1] * cos);
  }
  return points;
}

export function obstacleOf(item: Scenery): Obstacle {
  return { points: outlineOf(item), height: 3, style: 'rock' };
}

/** The dusk half is the dawn half turned by 180 degrees, with its own trees, lamps and stores. */
export function mirrored(items: readonly Scenery[]): Scenery[] {
  return items.map((item) => ({
    ...item,
    piece: item.piece.replace('_dawn', '_dusk'),
    x: -item.x,
    y: -item.y,
    turn: item.turn + Math.PI,
  }));
}
