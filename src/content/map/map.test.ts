import { describe, expect, it } from 'vitest';
import { World } from '../../sim/core/world.ts';
import { NavGrid } from '../../sim/nav/grid.ts';
import { Pathfinder } from '../../sim/nav/pathfinder.ts';
import { content } from '../index.ts';
import { meridian } from './meridian/index.ts';

describe.each(content.maps)('map $id', (map) => {
  const grid = new NavGrid(map);

  it('places every unit on free ground', () => {
    for (const spawn of map.spawns) {
      const def = content.units.find(({ id }) => id === spawn.def)!;
      // Structures of the big map are obstacles themselves.
      if (map.match && def.kind === 'structure') continue;
      expect(grid.walkable(spawn.x, spawn.y, def.radius), `${spawn.def} at ${spawn.x}, ${spawn.y}`).toBe(
        true,
      );
    }
    expect(grid.walkable(map.start.x, map.start.y, 0.75)).toBe(true);
  });
});

describe('Broken Meridian', () => {
  const grid = new NavGrid(meridian);
  const finder = new Pathfinder(grid);
  const { match, lanes = [], ledges = [] } = meridian;

  function wayLength(fromX: number, fromY: number, toX: number, toY: number, radius = 0.75): number {
    const path: number[] = [];
    finder.find(fromX, fromY, toX, toY, radius, path);
    let length = 0;
    let x = fromX;
    let y = fromY;
    for (let i = 0; i < path.length; i += 2) {
      length += Math.hypot(path[i] - x, path[i + 1] - y);
      x = path[i];
      y = path[i + 1];
    }
    return Math.hypot(toX - x, toY - y) < 1.5 ? length : Number.POSITIVE_INFINITY;
  }

  it('is the same land for both sides', () => {
    const { cols, rows, blocked } = grid;
    let different = 0;
    for (let i = 0; i < cols * rows; i++) if (blocked[i] !== blocked[cols * rows - 1 - i]) different++;
    expect(different).toBeLessThan(20);
  });

  it('leaves room around every structure', () => {
    for (const { def, x, y } of meridian.spawns) {
      const free = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => {
        const angle = (i / 8) * Math.PI * 2;
        return grid.walkable(x + Math.cos(angle) * 4.6, y + Math.sin(angle) * 4.6, 0.75);
      });
      expect(free.length, `${def} at ${x}, ${y}`).toBeGreaterThanOrEqual(4);
    }
  });

  it('keeps the lanes wide enough for a wave', () => {
    for (const lane of lanes) {
      for (let i = 2; i + 5 < lane.length; i += 2) {
        for (const t of [0, 0.25, 0.5, 0.75]) {
          const x = lane[i] + (lane[i + 2] - lane[i]) * t;
          const y = lane[i + 1] + (lane[i + 3] - lane[i + 1]) * t;
          const spot = { x: 0, y: 0 };
          grid.nearestWalkable(x, y, 2.5, spot);
          expect(Math.hypot(spot.x - x, spot.y - y), `lane at ${x}, ${y}`).toBeLessThan(3);
        }
      }
    }
  });

  it('connects the base with every camp, hollow, watchpost and the enemy', () => {
    const home = match!.hearths[0];
    const goals = [...match!.camps, ...match!.hollows, ...match!.watchposts, match!.hearths[1]];
    for (const { x, y } of goals) {
      const length = wayLength(home.x, home.y, x, y);
      expect(length, `way to ${x}, ${y}`).toBeLessThan(330);
    }
  });

  it('lets the giants walk where they have to', () => {
    const { patrol } = match!;
    for (let i = 0; i + 3 < patrol.length; i += 2) {
      const length = wayLength(patrol[i], patrol[i + 1], patrol[i + 2], patrol[i + 3], 2.3);
      expect(length, `from ${patrol[i]}, ${patrol[i + 1]}`).toBeLessThan(40);
    }
    for (const { x, y } of match!.hollows) expect(grid.walkable(x, y, 4)).toBe(true);
  });

  it('gives every camp a place to stand', () => {
    for (const { camp, x, y, facing } of match!.camps) {
      for (const { def, x: ahead, y: side } of match!.rules.camps[camp].units) {
        const unit = content.units.find(({ id }) => id === def)!;
        const px = x + ahead * Math.cos(facing) - side * Math.sin(facing);
        const py = y + ahead * Math.sin(facing) + side * Math.cos(facing);
        expect(grid.walkable(px, py, unit.radius), `${def} at ${px}, ${py}`).toBe(true);
      }
    }
  });

  it('has ledges that only lead down', () => {
    for (const { from, to } of ledges) {
      expect(grid.walkable(from[0], from[1], 0.75)).toBe(true);
      expect(grid.walkable(to[0], to[1], 0.9)).toBe(true);
      const down = wayLength(from[0], from[1], to[0], to[1]);
      const up = wayLength(to[0], to[1], from[0], from[1]);
      expect(down).toBeLessThan(15);
      expect(up).toBeGreaterThan(down + 10);
    }
  });

  it('lets champions jump down every ledge, wherever they click below', () => {
    for (const { from, to } of ledges) {
      const side = Math.sign(from[1]);
      for (const [x, y] of [
        [0, 0],
        [0.8, 0.8],
        [0, -2],
      ]) {
        const world = new World(content, { seed: 1, map: 'meridian' });
        const hero = world.join('juno', 0, 'mid', { talismans: [], oaths: [] });
        hero.x = from[0] + side * 1.2;
        hero.y = from[1] + side * 2.4;
        world.issue(hero.id, { type: 'move', x: to[0] + x, y: to[1] + side * y });
        for (let tick = 0; tick < 150; tick++) world.step();
        const gap = Math.hypot(hero.x - to[0] - x, hero.y - to[1] - side * y);
        expect(gap, `${from} with ${x}, ${y}`).toBeLessThan(0.1);
      }
    }
  });

  it('lets nobody get stuck next to a tower', () => {
    for (const side of [1, -1]) {
      const world = new World(content, { seed: 1, map: 'meridian' });
      const hero = world.join('juno', side === 1 ? 0 : 1, 'mid', { talismans: [], oaths: [] });
      // Between the Gate tower and the wall. The tower is alive, so it used to count as somebody to walk around.
      Object.assign(hero, { x: 84.06 * side, y: -7.59 * side });
      const from = { x: hero.x, y: hero.y };
      world.issue(hero.id, { type: 'move', x: -19 * side, y: -62.5 * side });
      hero.health = 1e6;
      for (let tick = 0; tick < 120; tick++) world.step();
      expect(Math.hypot(hero.x - from.x, hero.y - from.y)).toBeGreaterThan(7);
    }
  });

  it('has brush on open land only', () => {
    const patches = new Set(grid.brush);
    expect(patches.size - 1).toBe(meridian.brush!.length);
  });
});
