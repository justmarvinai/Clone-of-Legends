import { describe, expect, it } from 'vitest';
import { readMark } from '../../../sim/core/marks.ts';
import { ofType, run } from '../../../sim/testkit.ts';
import { duel, YARD_X, YARD_Y } from '../../testkit.ts';
import { sheepOf } from './flock.ts';

describe('Bastian', () => {
  it('Flock: every sheep catches one shot of a champion and returns later', () => {
    const { world, hero, units } = duel('bastian', [['juno', 1, 6, 0]]);
    world.issue(units[0].id, { type: 'attack', target: hero.id });
    const events = run(world, 1.2);
    expect(ofType(events, 'damage')).toHaveLength(0);
    expect(sheepOf(hero)).toBe(2);
    expect(readMark(hero.marks, 'flock')).toBe(2);
    run(world, 4);
    expect(sheepOf(hero)).toBe(0);
    expect(hero.health).toBeLessThan(hero.stats.health);
    world.issue(units[0].id, { type: 'stop' });
    run(world, 12);
    expect(sheepOf(hero)).toBe(1);
  });

  it('Send Them: throws everybody on the way up, then the sheep come back', () => {
    const { world, hero, units, cast } = duel('bastian', [
      ['juno', 1, 4, 0],
      ['juno', 1, 7, 0.5],
    ]);
    cast('Q', 8, 0);
    run(world, 0.9);
    expect(sheepOf(hero)).toBe(0);
    expect(units.every(({ lift }) => lift > 0)).toBe(true);
    cast('W', 0, 0);
    cast('Q', 8, 0);
    expect(ofType(run(world, 0.1), 'castRejected')).toHaveLength(1);
    run(world, 3);
    expect(sheepOf(hero)).toBe(3);
  });

  it('Gather Round: shields a friend and catches shots for them', () => {
    const { world, hero, units, cast } = duel('bastian', [
      ['juno', 0, 3, 0],
      ['juno', 1, 9, 0],
    ]);
    const [friend, foe] = units;
    cast('W', 3, 0);
    run(world, 0.1);
    expect(sheepOf(hero)).toBe(0);
    expect(readMark(friend.marks, 'flock')).toBe(3);
    expect(friend.shields).toHaveLength(1);
    world.issue(foe.id, { type: 'attack', target: friend.id });
    const events = run(world, 1.2);
    expect(ofType(events, 'damage')).toHaveLength(0);
    run(world, 2.2);
    // Whoever was broken stays broken, the others are with him again.
    expect(sheepOf(hero)).toBeLessThan(3);
    expect(sheepOf(hero)).toBeGreaterThan(0);
    expect(readMark(friend.marks, 'flock')).toBe(0);
  });

  it('Crook: swings the closest enemy to where he points, or a friend when there is none', () => {
    const { world, units, cast } = duel('bastian', [
      ['juno', 1, 2.5, 0],
      ['juno', 0, 0, 2],
    ]);
    cast('E', -4, 0);
    run(world, 0.8);
    expect(units[0].x - YARD_X).toBeCloseTo(-4, 1);
    expect(units[0].health).toBeLessThan(units[0].stats.health);
    expect(units[1].y - YARD_Y).toBeCloseTo(2, 1);
    const other = duel('bastian', [['juno', 0, 0, 2]]);
    other.cast('E', 0, -4);
    run(other.world, 0.8);
    expect(other.units[0].y - YARD_Y).toBeCloseTo(-4, 1);
    expect(other.units[0].health).toBe(other.units[0].stats.health);
  });

  it('Stampede: carries enemies along', () => {
    const { world, units, cast } = duel('bastian', [['juno', 1, 5, 2]]);
    cast('R', 10, 0);
    const events = run(world, 2);
    expect(ofType(events, 'damage')).toHaveLength(1);
    expect(units[0].x - YARD_X).toBeGreaterThan(9);
  });
});
