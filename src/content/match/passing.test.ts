import { describe, expect, it } from 'vitest';
import { distance } from '../../sim/core/math.ts';
import { run } from '../../sim/testkit.ts';
import { place, skipTo, startMatch } from '../testkit.ts';

/** Places where monsters narrow a path of the jungle or stand right on a corner of it. */
const TRAPS: [string, number[], number[]][] = [
  ['between a small monster and a wall', [-33.3, -33.3], [-27.8, -48.8]],
  ['a small monster on a corner', [-23.8, -32.3], [-29.3, -45.3]],
  ['a large monster on a corner', [64.8, 28.8], [73.8, 34.8]],
];

describe('the widest champion gets past camps', () => {
  it.each(TRAPS)('%s', (_, [fromX, fromY], [toX, toY]) => {
    const { world, heroes } = startMatch([['dunmarrow', 0, 'wild']]);
    const [walker] = heroes;
    skipTo(world, 100);
    place(world, walker, fromX, fromY);
    world.issue(walker.id, { type: 'move', x: toX, y: toY });
    for (let i = 0; i < 7; i++) {
      walker.health = walker.stats.health;
      run(world, 1);
    }
    expect(distance(walker.x, walker.y, toX, toY)).toBeLessThan(2);
  });
});
