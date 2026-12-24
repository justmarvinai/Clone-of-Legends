import { describe, expect, it } from 'vitest';
import { hasStatus } from '../../../sim/systems/status.ts';
import { ofType, run } from '../../../sim/testkit.ts';
import { duel, YARD_X, YARD_Y } from '../../testkit.ts';
import { lampsOf } from './lamps.ts';

describe('Oona', () => {
  it('Light the Way: at most four lamps, the oldest one goes out first', () => {
    const { world, hero, cast } = duel('oona', []);
    world.training.noCooldowns = true;
    for (let i = 0; i < 5; i++) {
      cast('W', 2 + i, 3);
      run(world, 0.3);
    }
    const lamps = lampsOf(world, hero);
    expect(lamps).toHaveLength(4);
    expect(lamps[0].x).toBeCloseTo(YARD_X + 3);
    run(world, 51);
    expect(lampsOf(world, hero)).toHaveLength(0);
  });

  it('Light the Way: friends on the line are faster, enemies break lamps with three attacks', () => {
    const { world, hero, units, cast } = duel('oona', [
      ['brannoch', 0, 3, 2],
      ['brannoch', 1, 0, -14],
    ]);
    world.training.noCooldowns = true;
    const [friend, enemy] = units;
    const speed = friend.stats.moveSpeed;
    cast('W', 0, 2);
    run(world, 0.3);
    expect(friend.stats.moveSpeed).toBeCloseTo(speed);
    cast('W', 7, 2);
    run(world, 0.5);
    expect(friend.stats.moveSpeed).toBeGreaterThan(speed * 1.1);
    const [lamp] = lampsOf(world, hero);
    enemy.x = lamp.x - 1.5;
    enemy.y = lamp.y;
    world.issue(enemy.id, { type: 'attack', target: lamp.id });
    run(world, 6);
    expect(lamp.alive).toBe(false);
  });

  it('Warm Glow: friends near a lamp recover', () => {
    const { world, units, cast } = duel('oona', [
      ['brannoch', 0, 3, 2],
      ['brannoch', 0, 14, 2],
    ]);
    const [near, far] = units;
    near.health = far.health = 100;
    cast('W', 2, 2);
    run(world, 4);
    expect(near.health).toBeGreaterThan(far.health + 10);
  });

  it('Flicker: flies straight without lamps, and along the lamps with them', () => {
    const { world, units, cast } = duel('oona', [
      ['straw.post', 1, 6, 8],
      ['straw.post', 1, 3, 0],
    ]);
    world.training.noCooldowns = true;
    cast('Q', 8, 0);
    const plain = ofType(run(world, 1), 'damage');
    expect(plain.map(({ target }) => target)).toEqual([units[1].id]);
    cast('W', 6, 0);
    run(world, 0.3);
    cast('W', 6, 7);
    run(world, 0.3);
    cast('W', 6, 7);
    run(world, 0.3);
    units[0].y = YARD_Y + 4;
    cast('Q', 8, 0);
    const events = run(world, 1.5);
    const along = ofType(events, 'damage');
    expect(along.map(({ target }) => target)).toEqual([units[1].id, units[0].id]);
    expect(along[1].amount).toBeCloseTo(along[0].amount * 1.2);
    expect(ofType(events, 'burst').filter(({ visual }) => visual === 'oona.relay').length).toBeGreaterThan(1);
  });

  it('Cup the Flame: shields a friend, or herself when nobody is meant', () => {
    const { world, hero, units, cast } = duel('oona', [['brannoch', 0, 4, 0]]);
    world.training.noCooldowns = true;
    cast('E', 4, 0.5);
    run(world, 0.1);
    const plain = units[0].shields[0].amount;
    expect(plain).toBeGreaterThan(50);
    cast('E', -10, -10);
    run(world, 0.1);
    expect(hero.shields).toHaveLength(1);
    cast('W', 4, 2);
    run(world, 0.3);
    cast('E', 4, 0);
    run(world, 0.1);
    expect(units[0].shields.at(-1)?.amount).toBeCloseTo(plain * 1.4);
  });

  it('Festival Night: heals friends and blinds only those who look into the light', () => {
    const { world, units, cast } = duel('oona', [
      ['brannoch', 0, 3, 0],
      ['juno', 1, 0, 4],
      ['juno', 1, 0, -4],
    ]);
    const [friend, watching, turned] = units;
    friend.health = 100;
    watching.facing = -Math.PI / 2;
    turned.facing = -Math.PI / 2;
    cast('R', 0, 0);
    run(world, 0.7);
    expect(friend.health).toBeGreaterThan(200);
    expect(hasStatus(watching, 'disarm')).toBe(true);
    expect(hasStatus(turned, 'disarm')).toBe(false);
  });
});
