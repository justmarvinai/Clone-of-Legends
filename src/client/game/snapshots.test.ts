import { describe, expect, it } from 'vitest';
import { SimHost } from '../../worker/host.ts';
import { SnapshotBuffer, TICK_MS } from './snapshots.ts';

const options = { seed: 1, map: 'yard', champion: 'juno', level: 6 };

describe('snapshot buffer', () => {
  it('moves units smoothly between ticks, even when messages arrive unevenly', () => {
    const host = new SimHost(options);
    const buffer = new SnapshotBuffer();
    host.command(1, { type: 'move', x: -20, y: 9 });
    const arrivals: { at: number; message: ReturnType<SimHost['tick']> }[] = [];
    for (let i = 1; i <= 60; i++) arrivals.push({ at: i * TICK_MS + (i % 3), message: host.tick() });
    const steps: number[] = [];
    let last = Number.NaN;
    for (let now = 0; now < 900; now += 1000 / 144) {
      while (arrivals.length > 0 && arrivals[0].at <= now) {
        const { at, message } = arrivals.shift()!;
        buffer.push(message, at);
      }
      if (!buffer.sample(now, () => {})) continue;
      const { y } = buffer.units.get(host.player.id)!;
      if (now > 300) steps.push(y - last);
      last = y;
    }
    const expected = 5.5 / 144;
    for (const step of steps) expect(Math.abs(step - expected)).toBeLessThan(expected * 0.25);
  });

  it('delivers every event once, in order', () => {
    const host = new SimHost(options);
    const buffer = new SnapshotBuffer();
    host.command(1, { type: 'cast', slot: 'Q', x: 0, y: 0 });
    const seen: string[] = [];
    for (let i = 1; i <= 60; i++) {
      buffer.push(host.tick(), i * TICK_MS);
      buffer.sample(i * TICK_MS, (event) => seen.push(event.type));
    }
    const own = seen.filter((type) => type.startsWith('cast'));
    expect(own).toEqual(['castStart', 'castRelease']);
  });
});
