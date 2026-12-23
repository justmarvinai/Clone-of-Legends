import { DAWN, DUSK } from '../core/constants.ts';
import type { World } from '../core/world.ts';

/** Metres between two minions of a wave. */
const SPACING = 1.5;

/** Sends minions down the lane of maps that have one. */
export function updateWaves(world: World): void {
  const { waves, lane } = world.map;
  if (!waves || !lane) return;
  const wave = Math.round((world.time - waves.first) / waves.every);
  // Exactly one tick matches the start of each wave.
  if (wave < 0 || world.tick !== world.ticksFor(waves.first + wave * waves.every)) return;
  for (const team of [DAWN, DUSK] as const) {
    let alive = 0;
    for (const unit of world.units)
      if (unit.team === team && unit.def.kind === 'minion' && unit.alive) alive++;
    const [x, y, nextX, nextY] =
      team === DAWN ? lane : [lane.at(-2)!, lane.at(-1)!, lane.at(-4)!, lane.at(-3)!];
    const facing = Math.atan2(nextY - y, nextX - x);
    waves.units[team].forEach((def, i) => {
      if (alive + i >= waves.limit) return;
      const side = (i % 2) * 2 - 1;
      const back = Math.floor(i / 2) * SPACING;
      const spot = {
        x: x - Math.cos(facing) * back - Math.sin(facing) * side * 0.7,
        y: y - Math.sin(facing) * back + Math.cos(facing) * side * 0.7,
      };
      world.grid.nearestWalkable(spot.x, spot.y, 0.5, spot);
      world.spawn({ def, team, x: spot.x, y: spot.y, facing });
    });
  }
}
