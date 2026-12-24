import { describe, expect, it } from 'vitest';
import { recipes } from './sounds.ts';

describe.each(Object.entries(recipes))('sound %s', (_, recipe) => {
  const data = recipe(24000);

  it('is audible, does not clip and ends in silence', () => {
    let loudest = 0;
    let energy = 0;
    for (const value of data) {
      expect(Number.isFinite(value)).toBe(true);
      loudest = Math.max(loudest, Math.abs(value));
      energy += value * value;
    }
    expect(loudest).toBeGreaterThan(0.3);
    expect(loudest).toBeLessThanOrEqual(1);
    expect(Math.sqrt(energy / data.length)).toBeGreaterThan(0.01);
    expect(Math.abs(data.at(-1)!)).toBeLessThan(0.02);
  });
});
