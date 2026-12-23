import { describe, expect, it } from 'vitest';
import { World } from '../../sim/core/world.ts';
import { canSee } from '../../sim/systems/vision.ts';
import { ofType, run } from '../../sim/testkit.ts';
import { content } from '../index.ts';
import { sundial } from '../map/sundial.ts';

const lane = () => new World(content, { seed: 5, map: 'sundial' });

describe('lane section', () => {
  it('is the same for both teams: every solid piece has a twin on the other side', () => {
    const corners = (points: readonly number[]) => {
      let x = 0;
      let y = 0;
      for (let i = 0; i < points.length; i += 2) {
        x += points[i];
        y += points[i + 1];
      }
      return [(2 * x) / points.length, (2 * y) / points.length];
    };
    const centers = sundial.obstacles.map(({ points }) => corners(points));
    for (const [x, y] of centers) {
      expect(centers.some(([a, b]) => Math.hypot(a + x, b + y) < 0.01)).toBe(true);
    }
  });

  it('sends waves that meet in the middle and fight', () => {
    const world = lane();
    run(world, 2.1);
    const minions = world.units.filter(({ def }) => def.kind === 'minion');
    expect(minions).toHaveLength(12);
    const events = run(world, 16);
    const deathSpots = ofType(events, 'damage')
      .filter(({ visual }) => visual.startsWith('minion'))
      .map(({ x }) => x);
    expect(deathSpots.length).toBeGreaterThan(5);
    const average = deathSpots.reduce((sum, x) => sum + x, 0) / deathSpots.length;
    expect(Math.abs(average)).toBeLessThan(5);
  });

  it('forgets fallen minions, so that a long match does not grow', () => {
    const world = lane();
    run(world, 90);
    expect(world.units.length).toBeLessThan(2 + 18 * 2 + 1);
    expect(world.units.every((unit) => unit.alive || world.time - unit.lastDamagedAt < 2.1)).toBe(true);
  });

  it('towers shoot minions first, and champions who hurt their champion', () => {
    const world = new World(content, {
      seed: 1,
      map: 'sundial',
      empty: true,
      spawns: [
        { def: 'tower.dawn', team: 0, x: -31, y: 5 },
        { def: 'juno', team: 1, x: -26, y: 0 },
        { def: 'shieldhand.dusk', team: 1, x: -24, y: 3 },
        { def: 'brannoch', team: 0, x: -33, y: -2 },
      ],
    });
    const [tower, juno, minion, brannoch] = world.units;
    minion.def = { ...minion.def, think: undefined };
    run(world, 0.5);
    expect(tower.target).toBe(minion.id);
    world.issue(juno.id, { type: 'attack', target: brannoch.id });
    run(world, 0.9);
    expect(tower.target).toBe(juno.id);
  });

  it('hides enemies in the fog until somebody comes near', () => {
    const world = new World(content, {
      seed: 1,
      map: 'sundial',
      empty: true,
      spawns: [
        { def: 'juno', team: 0, x: -20, y: 0 },
        { def: 'juno', team: 1, x: 20, y: 0 },
      ],
    });
    const [near, far] = world.units;
    run(world, 0.2);
    expect(canSee(world, 0, far)).toBe(false);
    near.x = 9;
    run(world, 0.2);
    expect(canSee(world, 0, far)).toBe(true);
  });
});

describe('sparring partners', () => {
  it('fight each other with their whole kit, using commands only', () => {
    const used: Record<string, Set<string>> = { 'juno.rival': new Set(), 'brannoch.rival': new Set() };
    for (const seed of [1, 2, 3, 4]) {
      const world = new World(content, {
        seed,
        map: 'sundial',
        empty: true,
        spawns: [
          { def: 'juno.rival', team: 0, x: -5, y: 0 },
          { def: 'brannoch.rival', team: 1, x: 5, y: 0 },
        ],
      });
      const [juno, brannoch] = world.units;
      for (const unit of [juno, brannoch]) world.setLevel(unit, 9);
      for (const cast of ofType(run(world, 40), 'castRelease')) {
        used[cast.unit === juno.id ? 'juno.rival' : 'brannoch.rival'].add(cast.slot);
      }
    }
    for (const [name, slots] of Object.entries(used))
      expect([...slots].sort(), name).toEqual(['E', 'Q', 'R', 'W']);
  });
});
