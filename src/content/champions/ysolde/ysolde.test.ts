import { describe, expect, it } from 'vitest';
import { readMark } from '../../../sim/core/marks.ts';
import { applyStatus, hasStatus, strengthOf } from '../../../sim/systems/status.ts';
import { ofType, run } from '../../../sim/testkit.ts';
import { duel, strike, YARD_X } from '../../testkit.ts';
import { debtShare } from './ledger.ts';

describe('Ysolde', () => {
  it('Ledger: damage of champions becomes a debt that her hits collect', () => {
    const { world, hero, units } = duel('ysolde', [['juno', 1, 1.8, 0]]);
    const [juno] = units;
    strike(world, juno, hero, 300, 'ability');
    expect(debtShare(hero, juno)).toBeCloseTo((300 * 0.32) / (80 + 24 * 5));
    expect(readMark(juno.marks, 'debt')).toBeGreaterThan(0);
    const before = debtShare(hero, juno);
    strike(world, hero, juno, 1);
    expect(debtShare(hero, juno)).toBeLessThan(before);
    // The rest lapses.
    run(world, 6.5);
    expect(debtShare(hero, juno)).toBe(0);
    expect(readMark(juno.marks, 'debt')).toBe(0);
  });

  it('Ledger: minions and training figures owe nothing', () => {
    const { world, hero, units } = duel('ysolde', [['straw.brute', 1, 1.8, 0]]);
    strike(world, units[0], hero, 300, 'ability');
    expect(readMark(units[0].marks, 'debt')).toBe(0);
  });

  it('Itemize: three thrusts, a new direction strikes harder, then the whole cooldown', () => {
    const { world, hero, units, cast } = duel('ysolde', [['straw.post', 1, 2.5, 0]]);
    cast('Q', 5, 0);
    const first = ofType(run(world, 0.45), 'damage')[0];
    expect(first.visual).toBe('ysolde.itemize');
    expect(hero.x).toBeGreaterThan(YARD_X + 1);
    expect(hero.abilities[0].duration).toBeCloseTo(0.3);
    units[0].x = hero.x + 1.5;
    units[0].y = hero.y + 2;
    world.issue(hero.id, { type: 'cast', slot: 'Q', x: units[0].x, y: units[0].y });
    const second = ofType(run(world, 0.45), 'damage')[0];
    expect(second.visual).toBe('ysolde.crosscut');
    expect(second.amount).toBeCloseTo(first.amount * 1.35, 3);
    world.issue(hero.id, { type: 'cast', slot: 'Q', x: hero.x + 5, y: hero.y });
    run(world, 0.3);
    expect(hero.abilities[0].readyAt - world.time).toBeGreaterThan(7);
    expect(hero.memory.gauge).toBe(0);
  });

  it('Itemize: the cooldown counts from the first thrust when the series is left open', () => {
    const { world, hero, cast } = duel('ysolde', []);
    cast('Q', 5, 0);
    run(world, 3.5);
    const { readyAt, rank, def } = hero.abilities[0];
    expect(readyAt - world.time).toBeCloseTo(def.cooldown[rank - 1] - 3.38, 1);
  });

  it('Escrow: half of the damage comes later, a takedown cancels it', () => {
    const { world, hero, units, cast } = duel('ysolde', [['juno', 1, 2, 0]]);
    const [juno] = units;
    cast('W', 0, 0);
    run(world, 0.1);
    const full = hero.health;
    strike(world, juno, hero, 200);
    expect(hero.health).toBeCloseTo(full - 100, 0);
    run(world, 2);
    const paying = hero.health;
    expect(ofType(run(world, 2), 'damage').every(({ visual }) => visual === 'ysolde.payment')).toBe(true);
    expect(hero.health).toBeLessThan(paying);
    run(world, 3);
    // Everything is paid, apart from what she recovers by herself.
    expect(full - hero.health).toBeGreaterThan(170);
    expect(full - hero.health).toBeLessThan(200);
  });

  it('Interest: two fast blows, the second one slows by the debt', () => {
    const { world, hero, units, cast } = duel('ysolde', [['juno', 1, 2, 0]]);
    const [juno] = units;
    strike(world, juno, hero, 400);
    const speed = hero.stats.attackSpeed;
    cast('E', 0, 0);
    run(world, 0.05);
    expect(hero.stats.attackSpeed).toBeGreaterThan(speed * 1.3);
    world.issue(hero.id, { type: 'attack', target: juno.id });
    const events = run(world, 1.6);
    expect(ofType(events, 'damage').filter(({ visual }) => visual === 'ysolde.interest')).toHaveLength(2);
    expect(strengthOf(juno, 'slow')).toBeGreaterThan(0.26);
    expect(hero.stats.attackSpeed).toBeCloseTo(speed);
  });

  it('Foreclosure: the debt stays, counts twice, and no slow holds her', () => {
    const { world, hero, units } = duel('ysolde', [['juno', 1, 5, 0]]);
    const [juno] = units;
    world.issue(hero.id, { type: 'cast', slot: 'R', x: juno.x, y: juno.y, target: juno.id });
    run(world, 0.5);
    const owed = debtShare(hero, juno);
    expect(owed).toBeGreaterThan(0);
    run(world, 6.5);
    expect(debtShare(hero, juno)).toBeCloseTo(owed);
    world.issue(hero.id, { type: 'attack', target: juno.id });
    run(world, 0.2);
    expect(hero.mods.has('ysolde.pursuit')).toBe(true);
    applyStatus(world, hero, 'slow', 2, juno, 0.5);
    expect(hasStatus(hero, 'slow')).toBe(false);
    // Running away from the debtor, she can be slowed like everybody else.
    world.issue(hero.id, { type: 'move', x: hero.x - 10, y: hero.y });
    run(world, 0.3);
    applyStatus(world, hero, 'slow', 2, juno, 0.5);
    expect(hasStatus(hero, 'slow')).toBe(true);
  });
});
