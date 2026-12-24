import { describe, expect, it } from 'vitest';
import { readMark } from '../../../sim/core/marks.ts';
import { ofType, run } from '../../../sim/testkit.ts';
import { duel, YARD_X } from '../../testkit.ts';
import { MOST_STEAM, setSteam, steamOf } from './steam.ts';

describe('Okko', () => {
  it('Full Steam: attacks raise the pressure, a pause takes it all', () => {
    const { world, hero, units } = duel('okko', [['straw.post', 1, 5, 0]]);
    const calm = hero.stats.attackSpeed;
    world.issue(hero.id, { type: 'attack', target: units[0].id });
    run(world, 4);
    expect(steamOf(hero)).toBeGreaterThan(2);
    expect(hero.stats.attackSpeed).toBeGreaterThan(calm * 1.05);
    world.issue(hero.id, { type: 'stop' });
    run(world, 2.8);
    expect(steamOf(hero)).toBe(0);
    expect(hero.stats.attackSpeed).toBeCloseTo(calm);
  });

  it('Full Steam: at level 16 it only goes down step by step', () => {
    const { world, hero } = duel('okko', [], 16);
    setSteam(hero, MOST_STEAM, world.time);
    run(world, 4.2);
    expect(steamOf(hero)).toBeGreaterThan(3);
    expect(steamOf(hero)).toBeLessThan(MOST_STEAM);
  });

  it('Hot Rivets: five attacks that soften the armor', () => {
    const { world, hero, units, cast } = duel('okko', [['juno', 1, 5, 0]]);
    const before = units[0].stats.armor;
    cast('Q', 0, 0);
    world.issue(hero.id, { type: 'attack', target: units[0].id });
    const hits = ofType(run(world, 3), 'damage');
    expect(hits.filter(({ visual }) => visual === 'okko.rivet').length).toBeGreaterThan(1);
    expect(readMark(units[0].marks, 'rivets')).toBeGreaterThan(1);
    expect(units[0].stats.armor).toBeLessThan(before * 0.9);
    world.issue(hero.id, { type: 'stop' });
    run(world, 4.5);
    expect(units[0].stats.armor).toBeCloseTo(before);
    expect(readMark(units[0].marks, 'rivets')).toBe(0);
  });

  it('Bulkhead: stops shots from the front, not his own', () => {
    const { world, hero, units, cast } = duel('okko', [['juno', 1, 6, 0]]);
    cast('W', 6, 0);
    run(world, 0.3);
    world.issue(units[0].id, { type: 'attack', target: hero.id });
    world.issue(hero.id, { type: 'attack', target: units[0].id });
    const hits = ofType(run(world, 1.4), 'damage');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every(({ target }) => target === units[0].id)).toBe(true);
  });

  it('Vent: pushes further with more steam, and uses it up', () => {
    const ways = [0, MOST_STEAM].map((steam) => {
      const { world, hero, units, cast } = duel('okko', [['juno', 1, 3, 0]]);
      setSteam(hero, steam, world.time);
      cast('E', 3, 0);
      run(world, 0.8);
      expect(steamOf(hero)).toBe(0);
      return units[0].x - YARD_X - 3;
    });
    expect(ways[0]).toBeCloseTo(1.5, 1);
    expect(ways[1]).toBeGreaterThan(3.3);
  });

  it('Launch Day: fires while he walks, through everybody', () => {
    const { world, hero, units, cast } = duel('okko', [
      ['straw.post', 1, 4, 3],
      ['straw.post', 1, 5.5, 4.2],
    ]);
    cast('R', 0, 0);
    run(world, 0.4);
    world.issue(hero.id, { type: 'move', x: YARD_X + 8, y: hero.y });
    const events = run(world, 1.4);
    expect(hero.x - YARD_X).toBeGreaterThan(5);
    const hits = ofType(events, 'damage').filter(({ visual }) => visual === 'okko.launch');
    expect(new Set(hits.map(({ target }) => target))).toEqual(new Set(units.map(({ id }) => id)));
    // Afterwards he has to stand again to fire.
    run(world, 6);
    expect(hero.strafing).toBe(false);
  });
});
