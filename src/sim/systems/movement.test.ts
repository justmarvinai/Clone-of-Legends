import { describe, expect, it } from 'vitest';
import { archer, makeWorld, run, target } from '../testkit.ts';
import { blink, push, startCharge, startDash } from './motion.ts';
import { applyStatus } from './status.ts';

const NOTHING = () => {};
const alone = (x = 0, y = 0) => {
  const world = makeWorld([{ def: 'archer', team: 0, x, y }]);
  return { world, unit: world.units[0] };
};

describe('walking', () => {
  it('starts on the next tick and covers exactly its speed', () => {
    const { world, unit } = alone();
    world.issue(unit.id, { type: 'move', x: -20, y: 0 });
    world.step();
    expect(unit.x).toBeCloseTo(-5 / 60);
    run(world, 1 - 1 / 60);
    expect(unit.x).toBeCloseTo(-5, 1);
  });

  it('stops to show off, but not all the time', () => {
    const { world, unit } = alone();
    world.issue(unit.id, { type: 'move', x: -20, y: 0 });
    run(world, 0.5);
    world.issue(unit.id, { type: 'taunt' });
    const seen = run(world, 1);
    world.issue(unit.id, { type: 'taunt' });
    seen.push(...run(world, 1));
    expect(seen.filter(({ type }) => type === 'taunt')).toHaveLength(1);
    expect(unit.x).toBeCloseTo(-2.5, 1);
  });

  it('goes around walls and arrives', () => {
    const { world, unit } = alone(6);
    world.issue(unit.id, { type: 'move', x: 14, y: 0 });
    run(world, 6);
    expect(unit.x).toBeCloseTo(14, 1);
    expect(unit.order).toBe('idle');
  });

  it('pushes through own minions, but not through those of the enemy', () => {
    const minion = { ...target, id: 'minion', kind: 'minion' as const };
    const wall = [-1.4, 0, 1.4].flatMap((y) => [{ def: 'minion', team: 0, x: -5, y } as const]);
    const far = (team: 0 | 1) => {
      const world = makeWorld(
        [{ def: 'archer', team: 0, x: -7, y: 0 }, ...wall.map((spawn) => ({ ...spawn, team }))],
        [archer, minion],
      );
      const [walker] = world.units;
      world.issue(walker.id, { type: 'move', x: -1, y: 0 });
      let detour = 0;
      for (let i = 0; i < 90; i++) {
        world.step();
        detour = Math.max(detour, Math.abs(walker.y));
      }
      return detour;
    };
    expect(far(0)).toBeLessThan(0.3);
    expect(far(1)).toBeGreaterThan(1.5);
  });

  it('finds its way past a structure that leaves only a narrow gap to the wall', () => {
    const tower = { ...target, id: 'tower', kind: 'structure' as const, radius: 1.4, anchored: true };
    // The wall ends at (10.5, 8): the straight way to the goal touches the tower.
    const world = makeWorld(
      [
        { def: 'archer', team: 0, x: 6, y: 7.6 },
        { def: 'tower', team: 0, x: 8, y: 10.4 },
      ],
      [archer, tower],
    );
    const [walker] = world.units;
    world.issue(walker.id, { type: 'move', x: 16, y: 10 });
    run(world, 4);
    expect(walker.x).toBeCloseTo(16, 1);
  });

  it('walks up to the near side of a structure to hit it', () => {
    const tower = { ...target, id: 'tower', kind: 'structure' as const, radius: 3, anchored: true };
    const world = makeWorld(
      [
        { def: 'target', team: 0, x: -20, y: 0 },
        { def: 'tower', team: 1, x: -8, y: 0 },
      ],
      [{ ...target, radius: 0.95, base: { ...target.base, range: 0.5 } }, tower],
    );
    const [fighter, wall] = world.units;
    world.issue(fighter.id, { type: 'attack', target: wall.id });
    run(world, 4);
    expect(wall.health).toBeLessThan(wall.stats.health);
    expect(Math.abs(fighter.y)).toBeLessThan(0.5);
  });

  it('walks around units that stand in the way', () => {
    const world = makeWorld([
      { def: 'archer', team: 0, x: -10, y: 0 },
      { def: 'target', team: 1, x: -5, y: 0 },
      { def: 'target', team: 1, x: -5, y: 1.5 },
      { def: 'target', team: 1, x: -5, y: -1.5 },
    ]);
    const [walker, ...others] = world.units;
    world.issue(walker.id, { type: 'move', x: 2, y: 0 });
    for (let i = 0; i < 240; i++) {
      world.step();
      for (const other of others) {
        expect(Math.hypot(other.x - walker.x, other.y - walker.y)).toBeGreaterThan(1.4);
      }
    }
    expect(walker.x).toBeCloseTo(2, 1);
  });

  it('squeezes past others when there is no way around them', () => {
    const wall = [-3, -1.5, 0, 1.5, 3].flatMap((y) => [
      { def: 'target', team: 1 as const, x: -5, y },
      { def: 'target', team: 1 as const, x: -11.4, y },
    ]);
    const sides = [-9.8, -8.2, -6.6].flatMap((x) => [
      { def: 'target', team: 1 as const, x, y: 1.6 },
      { def: 'target', team: 1 as const, x, y: -1.6 },
    ]);
    const world = makeWorld([{ def: 'archer', team: 0, x: -8.2, y: 0 }, ...wall, ...sides]);
    const [walker] = world.units;
    for (let i = 0; i < 40; i++) {
      // Somebody who clicks again and again gets through just the same.
      world.issue(walker.id, { type: 'move', x: 4, y: i % 2 });
      run(world, 0.13);
    }
    run(world, 1);
    expect(walker.x).toBeGreaterThan(2);
  });

  it('settles when the goal is taken by somebody else', () => {
    const world = makeWorld([
      { def: 'archer', team: 0, x: -6, y: 0 },
      { def: 'target', team: 1, x: 0, y: 0 },
    ]);
    world.issue(world.units[0].id, { type: 'move', x: 0, y: 0 });
    run(world, 5);
    expect(world.units[0].order).toBe('idle');
    expect(Math.abs(world.units[0].x)).toBeLessThan(2.6);
  });
});

describe('control effects', () => {
  it('slow uses the strongest slow only', () => {
    const { world, unit } = alone();
    applyStatus(world, unit, 'slow', 5, unit, 0.3);
    applyStatus(world, unit, 'slow', 5, unit, 0.5);
    world.issue(unit.id, { type: 'move', x: -20, y: 0 });
    run(world, 1);
    expect(unit.x).toBeCloseTo(-2.5, 1);
  });

  it('root and stun hold, and the order continues afterwards', () => {
    const { world, unit } = alone();
    applyStatus(world, unit, 'root', 0.5, unit);
    world.issue(unit.id, { type: 'move', x: -20, y: 0 });
    run(world, 0.45);
    expect(unit.x).toBe(0);
    run(world, 1);
    expect(unit.x).toBeLessThan(-4);
  });

  it('tenacity shortens them', () => {
    const { world, unit } = alone();
    unit.stats.tenacity = 0.5;
    applyStatus(world, unit, 'stun', 1, unit);
    run(world, 0.52);
    expect(unit.statuses).toHaveLength(0);
  });
});

describe('leaps', () => {
  it('cross a thin wall but never end inside it', () => {
    const { world, unit } = alone(8);
    startDash(world, unit, 12, 0, 0.3, 1);
    run(world, 0.4);
    expect(unit.x).toBeGreaterThan(11);
    expect(world.grid.walkable(unit.x, unit.y, 0.75)).toBe(true);
    blink(world, unit, 10.2, 0);
    expect(world.grid.walkable(unit.x, unit.y, 0.75)).toBe(true);
  });

  it('a blow in the middle of a leap over a wall lands beside the wall', () => {
    const { world, unit } = alone(8.6);
    startDash(world, unit, 12, 0, 0.4, 1);
    while (world.grid.walkable(unit.x, unit.y, unit.def.radius)) world.step();
    push(world, unit, 0, 1, 0, 0.3, 0.5);
    run(world, 0.4);
    expect(unit.motion).toBeNull();
    expect(world.grid.walkable(unit.x, unit.y, unit.def.radius)).toBe(true);
  });

  it('a blink in the middle of a leap ends the leap', () => {
    const { world, unit } = alone(-6);
    startDash(world, unit, -2, 0, 0.5, 1);
    run(world, 0.2);
    blink(world, unit, -6, 5);
    run(world, 0.5);
    expect(unit.motion).toBeNull();
    expect(unit.lift).toBe(0);
    expect(Math.hypot(unit.x + 6, unit.y - 5)).toBeLessThan(0.01);
  });

  it('a charge that begins above a wall ends beside it', () => {
    const { world, unit } = alone(8.6);
    startDash(world, unit, 12, 0, 0.4, 1);
    while (world.grid.walkable(unit.x, unit.y, unit.def.radius)) world.step();
    startCharge(world, unit, 0, 1, 5, 16, NOTHING, NOTHING);
    run(world, 0.6);
    expect(unit.motion).toBeNull();
    expect(world.grid.walkable(unit.x, unit.y, unit.def.radius)).toBe(true);
  });

  it('a charge that is cut short still cleans up', () => {
    const { world, unit } = alone(-6);
    let ended = 0;
    startCharge(world, unit, 1, 0, 8, 10, NOTHING, () => ended++);
    run(world, 0.2);
    push(world, unit, -1, 0, 2, 0.2, 0.3);
    run(world, 0.5);
    expect(ended).toBe(1);
  });

  it('pushes stop at walls', () => {
    const { world, unit } = alone(6);
    push(world, unit, 1, 0, 8, 0.3, 0);
    run(world, 0.4);
    expect(unit.x).toBeLessThan(9);
    expect(unit.x).toBeGreaterThan(8);
  });
});
