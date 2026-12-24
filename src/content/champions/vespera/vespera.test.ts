import { describe, expect, it } from 'vitest';
import { readMark } from '../../../sim/core/marks.ts';
import { hasStatus } from '../../../sim/systems/status.ts';
import { ofType, run } from '../../../sim/testkit.ts';
import { duel, YARD_X } from '../../testkit.ts';
import { annotate, sentenceOf } from './annotated.ts';

describe('Vespera', () => {
  it('Annotated: the third mark goes off, marks fade', () => {
    const { world, hero, units } = duel('vespera', [['straw.post', 1, 5, 0]]);
    const [post] = units;
    annotate(world, hero, post);
    annotate(world, hero, post);
    run(world, 0.1);
    expect(readMark(post.marks, 'ink')).toBe(2);
    const before = post.health;
    world.events.length = 0;
    annotate(world, hero, post);
    expect(ofType(world.events, 'damage')[0].visual).toBe('vespera.period');
    expect(post.health).toBeLessThan(before);
    run(world, 0.1);
    expect(readMark(post.marks, 'ink')).toBe(0);
    annotate(world, hero, post);
    run(world, 6.2);
    expect(readMark(post.marks, 'ink')).toBe(0);
  });

  it('Stroke: runs through everybody, weaker after the first', () => {
    const { world, cast } = duel('vespera', [
      ['straw.post', 1, 4, 0],
      ['straw.post', 1, 7, 0.4],
    ]);
    cast('Q', 9, 0);
    const hits = ofType(run(world, 0.8), 'damage');
    expect(hits).toHaveLength(2);
    expect(hits[1].amount).toBeCloseTo(hits[0].amount * 0.7);
  });

  it('Full Stop: stuns in the middle, slows at the rim', () => {
    const { world, units, cast } = duel('vespera', [
      ['juno', 1, 6, 0],
      ['juno', 1, 6, 2.8],
    ]);
    cast('W', 6, 0);
    run(world, 0.6);
    expect(hasStatus(units[0], 'stun')).toBe(false);
    run(world, 0.4);
    expect(hasStatus(units[0], 'stun')).toBe(true);
    expect(hasStatus(units[1], 'stun')).toBe(false);
    expect(hasStatus(units[1], 'slow')).toBe(true);
  });

  it('Strikethrough: dashes and strikes what lies on the way', () => {
    const { world, hero, cast } = duel('vespera', [
      ['straw.post', 1, 3, 0.8],
      ['straw.post', 1, 3, 4],
    ]);
    cast('E', 8, 0);
    const events = run(world, 0.5);
    expect(ofType(events, 'damage')).toHaveLength(1);
    expect(hero.x).toBeCloseTo(YARD_X + 5.4, 1);
  });

  it('Final Draft: needs a sentence and repeats it without moving her', () => {
    const { world, hero, cast } = duel('vespera', [['straw.post', 1, 6, 0]]);
    cast('R', 6, 0);
    expect(ofType(run(world, 0.1), 'castRejected')[0].reason).toBe('empty');
    cast('W', 6, 0);
    run(world, 1.5);
    cast('Q', 6, 0);
    run(world, 0.8);
    cast('E', -6, 0);
    run(world, 0.5);
    expect(sentenceOf(hero)).toEqual([2, 1, 3]);
    expect(readMark(hero.marks, 'third')).toBe(3);
    hero.x = YARD_X;
    const { x } = hero;
    cast('R', 6, 0);
    const visuals = ofType(run(world, 1.8), 'damage').map(({ visual }) => visual);
    // Three words on one target also set off the mark.
    expect([...new Set(visuals)].sort()).toEqual([
      'vespera.period',
      'vespera.stop',
      'vespera.strike',
      'vespera.stroke',
    ]);
    expect(hero.x).toBe(x);
  });

  it('forgets her sentence after a while', () => {
    const { world, hero, cast } = duel('vespera', []);
    cast('Q', 6, 0);
    run(world, 0.5);
    expect(sentenceOf(hero)).toEqual([1]);
    run(world, 12);
    expect(sentenceOf(hero)).toEqual([]);
  });
});
