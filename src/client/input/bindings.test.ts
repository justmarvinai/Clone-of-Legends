import { describe, expect, it } from 'vitest';
import { text } from '../ui/text.ts';
import { type ActionName, actions, bindingsOf, FIXED, keyName, keysOf, rebind } from './bindings.ts';
import { PING_DEAD_ZONE, pingFor } from './pings.ts';

const names = Object.keys(actions) as ActionName[];

describe('keys', () => {
  it('never mean two things', () => {
    const keys = names.flatMap((name) => keysOf(name, {}));
    expect(new Set(keys).size).toBe(keys.length);
    expect(bindingsOf({}).KeyQ).toEqual({ type: 'cast', slot: 'Q' });
  });

  it('all have a name in the settings', () => {
    for (const name of names.filter((name) => !FIXED.includes(name))) {
      expect(text.keys.names[name], name).toBeTruthy();
    }
  });

  it('change places when a taken one is chosen', () => {
    const own = rebind({}, 'castQ', 'KeyF');
    expect(bindingsOf(own).KeyF).toEqual({ type: 'cast', slot: 'Q' });
    expect(bindingsOf(own).KeyQ).toEqual({ type: 'cast', slot: 'F' });
    // Back to where it was: nothing is remembered any more.
    expect(rebind(own, 'castQ', 'KeyQ')).toEqual({});
  });

  it('leave every action with a key, whatever the player does', () => {
    let own = {};
    for (const [name, key] of [
      ['shop', 'KeyQ'],
      ['castW', 'KeyP'],
      ['champions', 'KeyW'],
      ['lock', 'KeyC'],
      ['recall', 'Mouse9'],
      ['castQ', 'KeyY'],
    ] as const) {
      own = rebind(own, name, key);
    }
    for (const name of names) expect(keysOf(name, own).length, name).toBeGreaterThan(0);
    const keys = names.flatMap((name) => keysOf(name, own));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('keep Escape and the arrows for themselves', () => {
    expect(rebind({}, 'castQ', 'Escape')).toEqual({});
    expect(rebind({}, 'castQ', 'ArrowUp')).toEqual({});
    expect(rebind({}, 'menu', 'KeyM')).toEqual({});
  });

  it('have readable names', () => {
    expect(['KeyQ', 'Digit4', 'Space', 'Escape', undefined].map(keyName)).toEqual([
      'Q',
      '4',
      'Space',
      'Esc',
      '–',
    ]);
  });
});

describe('ping wheel', () => {
  it('looks for small movements and turns clockwise from the top', () => {
    const far = PING_DEAD_ZONE + 10;
    expect(pingFor(5, -5)).toBe('look');
    expect([pingFor(0, -far), pingFor(far, 0), pingFor(0, far), pingFor(-far, 0)]).toEqual([
      'danger',
      'coming',
      'help',
      'missing',
    ]);
  });
});
