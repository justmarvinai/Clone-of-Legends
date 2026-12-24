import { describe, expect, it } from 'vitest';
import { readMark } from '../../../sim/core/marks.ts';
import { hasStatus } from '../../../sim/systems/status.ts';
import { ofType, run } from '../../../sim/testkit.ts';
import { SnapshotEncoder } from '../../../worker/encode.ts';
import { ABILITY_SLOTS, ABILITY_STRIDE, UNIT_STRIDE } from '../../../worker/protocol.ts';
import { duel, strike, YARD_X } from '../../testkit.ts';
import { FACE, faceOf } from './coin.ts';

describe('Nim', () => {
  it('Both Sides: the coin flips after every cast, the next attack pays out', () => {
    const { world, hero, units, cast } = duel('nim', [['straw.post', 1, 5, 0]]);
    expect(faceOf(hero)).toBe(FACE.heads);
    cast('Q', 0, 8);
    run(world, 0.4);
    expect(faceOf(hero)).toBe(FACE.tails);
    expect(readMark(hero.marks, 'coin')).toBe(FACE.tails);
    hero.health = 100;
    world.issue(hero.id, { type: 'attack', target: units[0].id });
    const events = run(world, 1);
    // Tails gives back health instead of hurting more.
    expect(ofType(events, 'heal').length).toBe(1);
    expect(ofType(events, 'damage').some(({ visual }) => visual === 'nim.pays')).toBe(false);
  });

  it('Toss: heads bounces to a second enemy', () => {
    const { world, cast } = duel('nim', [
      ['straw.post', 1, 5, 0],
      ['straw.post', 1, 6, 4],
    ]);
    cast('Q', 5, 0);
    const hits = ofType(run(world, 1.5), 'damage');
    expect(hits).toHaveLength(2);
    expect(hits[1].amount).toBeCloseTo(hits[0].amount * 0.85);
  });

  it('Toss: tails flies through everybody and comes back', () => {
    const { world, hero, cast } = duel('nim', [
      ['straw.post', 1, 4, 0],
      ['straw.post', 1, 7, 0],
    ]);
    hero.memory.tails = 1;
    cast('Q', 5, 0);
    const hits = ofType(run(world, 2), 'damage');
    expect(hits).toHaveLength(4);
    expect(hits[3].amount).toBeCloseTo(hits[0].amount * 0.7);
  });

  it('Call It: heads stuns, tails pulls in', () => {
    for (const tails of [0, 1]) {
      const { world, hero, units, cast } = duel('nim', [['juno', 1, 6, 2]]);
      hero.memory.tails = tails;
      cast('W', 6, 0);
      run(world, 1.2);
      expect(hasStatus(units[0], 'stun')).toBe(tails === 0);
      run(world, 0.4);
      expect(units[0].y - hero.y < 1).toBe(tails === 1);
    }
  });

  it('Sleight: heads leaves a double that the other side takes for Nim', () => {
    const { world, hero, units, cast } = duel('nim', [['juno', 1, 7, 0]]);
    cast('E', 0, 6);
    run(world, 0.2);
    const double = world.units.find(({ def }) => def.decoy)!;
    expect(double.health).toBeCloseTo(hero.health, 0);
    expect(hero.stealthUntil).toBe(0);
    const defsFor = (viewer: typeof hero) => {
      const encoder = new SnapshotEncoder();
      const out = new Float32Array(encoder.encode(world, viewer, undefined));
      const start = ABILITY_SLOTS.length * ABILITY_STRIDE;
      return Array.from({ length: encoder.units }, (_, i) => out[start + i * UNIT_STRIDE + 1]);
    };
    expect(defsFor(units[0])).not.toContain(double.defIndex);
    expect(defsFor(units[0]).filter((index) => index === hero.defIndex)).toHaveLength(2);
    expect(defsFor(hero)).toContain(double.defIndex);
    // Blows are felt more, and its end hurts whoever stands close.
    units[0].x = double.x + 1.5;
    units[0].y = double.y;
    world.events.length = 0;
    strike(world, units[0], double, double.health / 2);
    run(world, 0.1);
    expect(double.alive).toBe(false);
    expect(units[0].health).toBeLessThan(units[0].stats.health);
  });

  it('Sleight: tails makes him vanish', () => {
    const { world, hero, cast } = duel('nim', []);
    hero.memory.tails = 1;
    cast('E', 6, 0);
    run(world, 0.4);
    expect(hero.stealthUntil).toBeGreaterThan(world.time);
    expect(hero.x).toBeCloseTo(YARD_X + 4.4, 1);
    expect(world.units.some(({ def }) => def.decoy)).toBe(false);
  });

  it('Double or Nothing: both faces at once, ready again, but he takes more', () => {
    const { world, hero, units, cast } = duel('nim', [
      ['straw.post', 1, 4, 0],
      ['straw.post', 1, 4, 4],
    ]);
    cast('Q', 0, -8);
    run(world, 0.5);
    cast('R', 0, 0);
    run(world, 0.4);
    expect(faceOf(hero)).toBe(FACE.both);
    cast('Q', 5, 0);
    const hits = ofType(run(world, 1.5), 'damage');
    // There, over to the second one, and back.
    expect(hits).toHaveLength(3);
    const before = hero.health;
    strike(world, units[0], hero, 100);
    expect(before - hero.health).toBeCloseTo(115, 0);
    run(world, 6);
    expect(faceOf(hero)).not.toBe(FACE.both);
  });
});
