import { describe, expect, it } from 'vitest';
import { NavGrid } from '../../sim/nav/grid.ts';
import { content } from '../index.ts';

describe.each(content.maps)('map $id', (map) => {
  const grid = new NavGrid(map);

  it('places every unit on free ground', () => {
    for (const spawn of map.spawns) {
      const def = content.units.find(({ id }) => id === spawn.def)!;
      expect(grid.walkable(spawn.x, spawn.y, def.radius), `${spawn.def} at ${spawn.x}, ${spawn.y}`).toBe(
        true,
      );
    }
    expect(grid.walkable(map.start.x, map.start.y, 0.75)).toBe(true);
  });
});
