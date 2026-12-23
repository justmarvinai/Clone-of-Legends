import { describe, expect, it } from 'vitest';
import { SimHost } from './host.ts';
import { ABILITY_SLOTS, ABILITY_STRIDE, UNIT_FIELDS, UNIT_STRIDE } from './protocol.ts';

const options = { seed: 1, map: 'yard', champion: 'juno', level: 6 };

describe('snapshots', () => {
  it('have one field name per number', () => {
    expect(UNIT_FIELDS).toHaveLength(UNIT_STRIDE);
  });

  it('acknowledge commands and carry the player', () => {
    const host = new SimHost(options);
    host.command(5, { type: 'move', x: -10, y: -4 });
    const snapshot = host.tick();
    expect(snapshot.ack).toBe(5);
    const data = new Float32Array(snapshot.buffer);
    const start = ABILITY_SLOTS.length * ABILITY_STRIDE;
    const last = start + (snapshot.units - 1) * UNIT_STRIDE;
    expect(data[last]).toBe(host.player.id);
    expect(data[last + UNIT_FIELDS.indexOf('x')]).toBeCloseTo(host.player.x, 4);
  });

  it('leave out enemies hidden in smoke', () => {
    const host = new SimHost(options);
    const before = host.tick().units;
    // The smoke covers a post, Juno stays outside.
    host.command(1, { type: 'cast', slot: 'W', x: -11, y: 3 });
    let after = before;
    for (let i = 0; i < 30; i++) after = host.tick().units;
    expect(after).toBeLessThan(before);
  });

  it('reuse returned buffers', () => {
    const host = new SimHost(options);
    const first = host.tick();
    host.recycle(first.buffer);
    expect(host.tick().buffer).toBe(first.buffer);
  });
});

describe('sparring partner', () => {
  const lane = { ...options, map: 'sundial' };
  const partner = (host: SimHost) =>
    host.world.units.find(({ def, team, alive }) => alive && team === 1 && def.kind === 'champion');

  it('comes and goes with the switch, without counting as a kill', () => {
    const host = new SimHost(lane);
    expect(partner(host)?.def.id).toBe('brannoch.rival');
    host.train({ type: 'opponent', on: false });
    const events = host.tick().events;
    expect(partner(host)).toBeUndefined();
    expect(events.some(({ type }) => type === 'death')).toBe(false);
    host.train({ type: 'setLevel', level: 11 });
    host.train({ type: 'opponent', on: true });
    expect(partner(host)?.level).toBe(11);
  });

  it('stays away on maps without a place for it', () => {
    expect(partner(new SimHost(options))).toBeUndefined();
  });
});

describe('performance scene', () => {
  it('is already crowded when the player joins', () => {
    const { world } = new SimHost({ ...options, map: 'stress' });
    const alive = world.units.filter((unit) => unit.alive);
    expect(alive.filter(({ def }) => def.kind === 'minion').length).toBeGreaterThan(40);
    expect(alive.filter(({ def }) => def.kind === 'champion').length).toBeGreaterThan(7);
  });
});
