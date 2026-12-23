import { describe, expect, it } from 'vitest';
import { DamageMeter } from './hud.ts';
import { Meter, Samples } from './meter.ts';

describe('performance numbers', () => {
  it('forgets old samples and finds percentiles', () => {
    const samples = new Samples(100);
    for (let i = 1; i <= 300; i++) samples.add(i);
    expect(samples.size).toBe(100);
    expect(samples.average()).toBeCloseTo(250.5);
    expect(samples.percentile(0.99)).toBe(300);
  });

  it('measures input delay from the key press to the first picture that shows the command', () => {
    const meter = new Meter();
    meter.input(1, 100);
    meter.input(2, 110);
    meter.shown(0, 120);
    expect(meter.report(0, 0).inputCount).toBe(0);
    meter.shown(1, 130);
    meter.shown(2, 150);
    const { inputMs, inputCount } = meter.report(0, 0);
    expect(inputCount).toBe(2);
    expect(inputMs).toBeCloseTo(35);
  });
});

describe('damage per second', () => {
  it('counts output between the first and last hit and starts over after a break', () => {
    const meter = new DamageMeter();
    for (const at of [10, 11, 12]) meter.add(at, 50);
    expect(meter.dps(12)).toBeCloseTo(50);
    expect(meter.dps(20)).toBe(0);
    meter.add(30, 80);
    expect(meter.dps(30)).toBe(0);
    expect(meter.lastHit).toBe(80);
  });
});
