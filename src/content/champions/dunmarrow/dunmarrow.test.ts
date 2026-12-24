import { describe, expect, it } from 'vitest';
import { hypot } from '../../../sim/core/math.ts';
import type { Unit } from '../../../sim/core/unit.ts';
import { hasStatus } from '../../../sim/systems/status.ts';
import { ofType, run } from '../../../sim/testkit.ts';
import { duel, skipTo, startMatch, strike, YARD_X, YARD_Y } from '../../testkit.ts';
import { barrowsOf, raise } from './barrows.ts';

const shieldOf = (unit: Unit) => unit.shields.reduce((sum, { amount }) => sum + amount, 0);

describe('Dunmarrow', () => {
  it('Barrows: a cleared camp and a fallen champion are buried, five at most', () => {
    const { world, heroes } = startMatch([
      ['dunmarrow', 0, 'wild'],
      ['juno', 1, 'low'],
    ]);
    const [king, juno] = heroes;
    skipTo(world, 95);
    run(world, 0.1);
    const camp = world.match!.camps[0];
    king.health = king.stats.health * 0.5;
    const before = king.health;
    for (const monster of camp.units.slice()) strike(world, king, monster);
    const [barrow] = barrowsOf(world, king);
    expect(hypot(barrow.x - camp.spot.x, barrow.y - camp.spot.y)).toBeLessThan(5);
    expect(king.health).toBeGreaterThan(before);
    strike(world, king, juno);
    expect(barrowsOf(world, king)).toHaveLength(2);
    for (let i = 0; i < 5; i++) raise(world, king, camp.spot.x, camp.spot.y);
    expect(barrowsOf(world, king)).toHaveLength(5);
    expect(barrow.alive).toBe(false);
  });

  it('Barrows: enemies trample them down, nobody can strike them', () => {
    const { world, hero, units } = duel('dunmarrow', [['juno', 1, 6, 0]]);
    const barrow = raise(world, hero, YARD_X + 10, YARD_Y);
    strike(world, units[0], barrow, 100);
    expect(barrow.alive).toBe(true);
    run(world, 2);
    expect(barrow.alive).toBe(true);
    units[0].x = barrow.x + 1;
    units[0].y = barrow.y;
    run(world, 0.8);
    expect(barrow.alive).toBe(true);
    run(world, 0.8);
    expect(barrow.alive).toBe(false);
    // Also while he waits for his own return.
    const last = raise(world, hero, YARD_X - 10, YARD_Y);
    strike(world, units[0], hero, 1e5);
    expect(hero.alive).toBe(false);
    units[0].x = last.x + 1;
    units[0].y = last.y;
    run(world, 1.6);
    expect(last.alive).toBe(false);
  });

  it('Grave Rake: pulls everybody on the line closer', () => {
    const { world, units, cast } = duel('dunmarrow', [
      ['juno', 1, 5, 0],
      ['juno', 1, 0, 4],
    ]);
    cast('Q', 5, 0);
    expect(ofType(run(world, 0.8), 'damage')).toHaveLength(1);
    expect(units[0].x - YARD_X).toBeCloseTo(3, 1);
    expect(units[1].y - YARD_Y).toBeCloseTo(4, 1);
  });

  it('Muster the Dead: a column from every barrow close enough, the later ones hurt less', () => {
    const { world, hero, cast } = duel('dunmarrow', [['straw.post', 1, 7, 0]]);
    raise(world, hero, YARD_X + 7, YARD_Y - 5);
    cast('W', 7, 0);
    const hits = ofType(run(world, 2), 'damage');
    expect(hits).toHaveLength(2);
    expect(Math.min(...hits.map(({ amount }) => amount))).toBeCloseTo(
      Math.max(...hits.map(({ amount }) => amount)) / 2,
    );
  });

  it('Grave Goods: the shield grows with every barrow', () => {
    const { world, hero, cast } = duel('dunmarrow', []);
    cast('E', 0, 0);
    run(world, 0.1);
    const plain = shieldOf(hero);
    hero.shields.length = 0;
    raise(world, hero, YARD_X + 4, YARD_Y);
    raise(world, hero, YARD_X - 4, YARD_Y);
    for (const ability of hero.abilities) ability.readyAt = 0;
    cast('E', 0, 0);
    run(world, 0.1);
    expect(shieldOf(hero)).toBeCloseTo(plain + 2 * 12, 0);
  });

  it('State Funeral: throws enemies back to the side they came from', () => {
    const { world, units, cast } = duel('dunmarrow', [
      ['juno', 1, 6, 0],
      ['juno', 1, 6, 8.5],
    ]);
    const [inside, outside] = units;
    cast('R', 6, 0);
    run(world, 0.6);
    world.issue(inside.id, { type: 'move', x: YARD_X + 6, y: YARD_Y - 12 });
    world.issue(outside.id, { type: 'move', x: YARD_X + 6, y: YARD_Y });
    const seen: number[] = [];
    let slowed = false;
    for (let i = 0; i < 28; i++) {
      run(world, 0.1);
      seen.push(hypot(inside.x - YARD_X - 6, inside.y - YARD_Y));
      seen.push(-hypot(outside.x - YARD_X - 6, outside.y - YARD_Y));
      slowed ||= hasStatus(inside, 'slow');
    }
    expect(Math.max(...seen)).toBeLessThan(5.4);
    expect(Math.max(...seen.filter((gap) => gap < 0))).toBeLessThan(-5.3);
    expect(slowed).toBe(true);
  });
});
