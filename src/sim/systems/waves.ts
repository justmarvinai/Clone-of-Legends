import { DAWN, DUSK } from '../core/constants.ts';
import type { WaveDef } from '../core/mapdef.ts';
import type { World } from '../core/world.ts';
import { isDark } from './structures.ts';

/** Metres between two minions of a wave. */
const SPACING = 1.5;

/** Sends minions down every lane of the map. */
export function updateWaves(world: World): void {
  const { waves, lanes } = world.map;
  if (!waves || !lanes) return;
  const wave = Math.round((world.time - waves.first) / waves.every);
  // Exactly one tick matches the start of each wave.
  if (wave < 0 || world.tick !== world.ticksFor(waves.first + wave * waves.every)) return;
  if (wave === 0 && world.match) world.emit({ type: 'news', news: 'waves', team: 2, x: 0, y: 0 });
  lanes.forEach((points, lane) => {
    for (const team of [DAWN, DUSK] as const) sendWave(world, waves, points, lane, team, wave);
  });
}

function sendWave(
  world: World,
  waves: WaveDef,
  points: readonly number[],
  lane: number,
  team: 0 | 1,
  wave: number,
): void {
  let alive = 0;
  for (const unit of world.units) {
    if (unit.team === team && unit.def.kind === 'minion' && unit.alive && unit.memory.lane === lane) alive++;
  }
  const [x, y, nextX, nextY] =
    team === DAWN ? points : [points.at(-2)!, points.at(-1)!, points.at(-4)!, points.at(-3)!];
  const facing = Math.atan2(nextY - y, nextX - x);
  const level = waves.levelEvery ? 1 + Math.floor(world.time / waves.levelEvery) : 1;
  marchingOrder(world, waves, lane, team, wave).forEach((def, i) => {
    if (alive + i >= waves.limit) return;
    const side = (i % 2) * 2 - 1;
    const back = Math.floor(i / 2) * SPACING;
    const spot = {
      x: x - Math.cos(facing) * back - Math.sin(facing) * side * 0.7,
      y: y - Math.sin(facing) * back + Math.cos(facing) * side * 0.7,
    };
    world.grid.nearestWalkable(spot.x, spot.y, 0.9, spot);
    const unit = world.spawn({ def, team, x: spot.x, y: spot.y, facing });
    unit.memory.lane = lane;
    if (level > 1) world.setLevel(unit, level);
  });
}

/** Who walks in a wave: shields in front, siege engines in the middle, throwers behind. */
function marchingOrder(world: World, waves: WaveDef, lane: number, team: 0 | 1, wave: number): string[] {
  const order = [...waves.units[team]];
  const { siege, elite } = waves;
  if (!siege) return order;
  const dark = elite && world.match && isDark(world.match, 1 - team, lane);
  let count = 0;
  for (const step of siege.plan) {
    if (world.time < step.from) continue;
    count = (wave + 1) % step.nth === 0 ? step.count : 0;
  }
  const middle = Math.ceil(order.length / 2);
  if (dark) order.splice(middle, 0, elite[team]);
  else for (let i = 0; i < count; i++) order.splice(middle, 0, siege.units[team]);
  return order;
}
