import { expect, test } from 'vitest';
import { Benchmark, recommend } from './benchmark.ts';

/** Runs the whole test with a fixed frame time per level. */
function run(frameTimes: readonly [number, number, number]): Benchmark {
  const test = new Benchmark();
  for (let i = 0; i < 20_000 && !test.done; i++) {
    test.frame(frameTimes[test.results.length], 3, 5, 200, 400_000);
  }
  return test;
}

test('measures all three levels one after the other', () => {
  const { results, done } = run([10, 8, 5]);
  expect(done).toBe(true);
  expect(results.map(({ level }) => level)).toEqual(['high', 'medium', 'low']);
  expect(results[0].fps).toBeCloseTo(100, 0);
  expect(results[2].fps).toBeCloseTo(200, 0);
  expect(results[0].gpuMs).toBeCloseTo(5);
});

test('recommends the best level that runs smoothly', () => {
  expect(recommend(run([8, 8, 8]).results)).toBe('high');
  expect(recommend(run([25, 14, 8]).results)).toBe('medium');
  expect(recommend(run([60, 40, 30]).results)).toBe('low');
});
