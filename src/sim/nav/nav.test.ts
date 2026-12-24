import { describe, expect, it } from 'vitest';
import { distance } from '../core/math.ts';
import { Rng } from '../core/rng.ts';
import { field } from '../testkit.ts';
import { NavGrid } from './grid.ts';
import { Pathfinder } from './pathfinder.ts';

const grid = new NavGrid(field);
const finder = new Pathfinder(grid);

describe('grid', () => {
  it('measures clearance to walls and to the map border', () => {
    expect(grid.walkable(5, 0, 0.75)).toBe(true);
    expect(grid.walkable(10, 0, 0.1)).toBe(false);
    expect(grid.walkable(9.1, 0, 0.75)).toBe(false);
    expect(grid.walkable(-29.8, 0, 0.75)).toBe(false);
    expect(grid.walkable(-31, 0, 0)).toBe(false);
  });

  it('finds the closest free point', () => {
    const spot = { x: 0, y: 0 };
    grid.nearestWalkable(9.8, 0, 0.75, spot);
    expect(spot.x).toBeLessThan(9);
    expect(distance(9.8, 0, spot.x, spot.y)).toBeLessThan(1.8);
  });
});

describe('structures on the grid', () => {
  it('blocks the ground under a structure until it falls, and leaves its neighbours alone', () => {
    const own = new NavGrid(field);
    const before = own.clearance.slice();
    own.occupy(-10, 0, 1.5);
    own.occupy(-10, 5, 1.5);
    expect(own.walkable(-10, 1.6, 0.75)).toBe(false);
    expect(own.walkable(-10, -3, 0.75)).toBe(true);
    own.vacate(-10, 0);
    expect(own.walkable(-10, 0, 0.75)).toBe(true);
    expect(own.walkable(-10, 4, 0.75)).toBe(false);
    own.vacate(-10, 5);
    expect(own.clearance).toEqual(before);
  });

  it('never sends anybody into a gap that is too tight to leave again', () => {
    // Four pillars around a single free spot.
    const own = new NavGrid(field);
    for (const [x, y] of [
      [-12, 0],
      [-8, 0],
      [-10, 2],
      [-10, -2],
    ])
      own.occupy(x, y, 1);
    expect(own.walkable(-10.1, 0.1, 0.75)).toBe(true);
    const spot = { x: 0, y: 0 };
    own.nearestWalkable(-10.1, 0.1, 0.75, spot);
    expect(distance(spot.x, spot.y, -10, 0)).toBeGreaterThan(2);
  });
});

describe('pathfinder', () => {
  it('goes straight when nothing is in the way', () => {
    const path: number[] = [];
    finder.find(-10, 0, 5, 3, 0.75, path);
    expect(path).toEqual([5, 3]);
  });

  it('walks around a wall on a short route that never touches it', () => {
    const path: number[] = [];
    finder.find(5, 0, 15, 0, 0.75, path);
    let x = 5;
    let y = 0;
    let length = 0;
    for (let i = 0; i < path.length; i += 2) {
      expect(grid.lineClear(x, y, path[i], path[i + 1], 0.75)).toBe(true);
      length += distance(x, y, path[i], path[i + 1]);
      x = path[i];
      y = path[i + 1];
    }
    expect([x, y]).toEqual([15, 0]);
    // Ideal route: up to the corner, along the end of the wall, back down.
    expect(length).toBeLessThan((2 * Math.hypot(4.5, 8.75) + 1) * 1.05);
  });

  it('always ends at a reachable point, wherever it is sent', () => {
    const rng = new Rng(5);
    const path: number[] = [];
    for (let i = 0; i < 300; i++) {
      const start = { x: 0, y: 0 };
      grid.nearestWalkable(rng.range(-30, 30), rng.range(-20, 20), 0.75, start);
      finder.find(start.x, start.y, rng.range(-34, 34), rng.range(-24, 24), 0.75, path);
      expect(path.length).toBeGreaterThan(0);
      expect(grid.walkable(path.at(-2)!, path.at(-1)!, 0.75)).toBe(true);
    }
  });
});
