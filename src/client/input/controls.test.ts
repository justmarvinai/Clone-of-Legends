import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Command } from '../../sim/core/commands.ts';
import type { Slot } from '../../sim/core/constants.ts';
import type { CastMode } from '../app/settings.ts';
import { bindingsOf } from './bindings.ts';
import { Controls, type UiAction } from './controls.ts';

/** Just enough of a browser for mouse and keyboard. */
class FakeElement extends EventTarget {
  ownClicks = false;
  type = 'search';
  blur = vi.fn();
  setPointerCapture(): void {}
  closest(): FakeElement | null {
    return this.ownClicks ? this : null;
  }
}
class FakeInput extends FakeElement {}

let sent: Command[];
let done: string[];
let mode: CastMode;
let hovered: number;
let onMap: boolean;
let learnable: Slot[];
let controls: Controls;
const surface = new FakeElement();

beforeEach(() => {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal('Element', FakeElement);
  vi.stubGlobal('HTMLInputElement', FakeInput);
  vi.stubGlobal('HTMLSelectElement', class {});
  [sent, done, mode, hovered, onMap, learnable] = [[], [], 'quick', 0, false, []];
  const bindings = bindingsOf({});
  controls = new Controls(surface as unknown as HTMLElement, {
    bindings: () => bindings,
    send: (command) => sent.push(command),
    ground: () => ({ x: controls.scroll.pointerX, y: -controls.scroll.pointerY }),
    onMap: () => onMap,
    hovered: (championsOnly) => (championsOnly ? 0 : hovered),
    aimable: (slot) => slot !== 'B',
    learnable: (slot) => learnable.includes(slot),
    mark: () => {},
    castMode: () => mode,
    action: (type: UiAction) => done.push(type),
    choose: (index) => done.push(`choose${index}`),
    wheel: (at) => done.push(at ? 'open' : 'closed'),
    zoom: () => {},
    drag: () => {},
  });
});
afterEach(() => {
  controls.dispose();
  vi.unstubAllGlobals();
});

/** Sends an event to the window as if it came from an element. Returns whether the browser may still react. */
function fire(type: string, fields: object, target: FakeElement = surface): boolean {
  const event = new Event(type, { cancelable: true });
  Object.defineProperty(event, 'target', { value: target });
  for (const [name, value] of Object.entries(fields)) Object.defineProperty(event, name, { value });
  return window.dispatchEvent(event);
}
const press = (code: string, extra = {}, target?: FakeElement) => fire('keydown', { code, ...extra }, target);
const release = (code: string) => fire('keyup', { code });
const move = (clientX: number, clientY: number) => fire('pointermove', { clientX, clientY });
const down = (button: number, extra = {}, target?: FakeElement) =>
  fire('pointerdown', { button, clientX: 10, clientY: 20, ...extra }, target);

describe('casting', () => {
  it('happens at once, or waits for the click, or for the release of the key', () => {
    press('KeyQ');
    expect(sent.pop()).toMatchObject({ type: 'cast', slot: 'Q' });
    mode = 'confirm';
    press('KeyQ');
    release('KeyQ');
    expect(sent).toEqual([]);
    down(0);
    expect(sent.pop()).toMatchObject({ type: 'cast', slot: 'Q', x: 10, y: -20 });
    mode = 'release';
    press('KeyE');
    expect(sent).toEqual([]);
    release('KeyE');
    expect(sent.pop()).toMatchObject({ type: 'cast', slot: 'E' });
  });

  it('never waits for a place when the ability needs none', () => {
    mode = 'confirm';
    press('KeyB');
    expect(sent.pop()).toMatchObject({ type: 'cast', slot: 'B' });
  });

  it('names the enemy under the cursor as the target', () => {
    hovered = 42;
    press('KeyD');
    expect(sent.pop()).toMatchObject({ target: 42 });
  });

  it('can be broken off with Escape or a right click, without walking there', () => {
    mode = 'confirm';
    press('KeyW');
    press('Escape');
    expect(controls.aim).toBeNull();
    expect(done).toEqual([]);
    press('KeyW');
    down(2);
    expect(controls.aim).toBeNull();
    expect(sent).toEqual([]);
  });

  it('works from the button too', () => {
    controls.press('R', 0);
    expect(controls.aim).toMatchObject({ kind: 'cast', slot: 'R' });
    down(0);
    expect(sent.pop()).toMatchObject({ slot: 'R' });
  });
});

describe('learning', () => {
  it('takes Shift or Ctrl with the key of the ability', () => {
    learnable = ['Q'];
    press('KeyQ', { ctrlKey: true });
    press('KeyQ', { shiftKey: true });
    expect(sent).toEqual([
      { type: 'skill', slot: 'Q' },
      { type: 'skill', slot: 'Q' },
    ]);
  });

  it('never lets Ctrl+R reload the page', () => {
    expect(press('KeyR', { ctrlKey: true })).toBe(false);
    expect(sent).toEqual([]);
    // Other shortcuts stay with the browser.
    expect(press('KeyT', { ctrlKey: true })).toBe(true);
  });
});

describe('moving and attacking', () => {
  it('works on the ground, on enemies and on top of the interface', () => {
    down(2);
    expect(sent.pop()).toEqual({ type: 'move', x: 10, y: -20 });
    hovered = 7;
    down(2, {}, new FakeElement());
    expect(sent.pop()).toEqual({ type: 'attack', target: 7 });
  });

  it('leaves right clicks to windows that use them', () => {
    const shop = new FakeElement();
    shop.ownClicks = true;
    down(2, {}, shop);
    expect(sent).toEqual([]);
  });

  it('only meets champions while the key is held', () => {
    hovered = 7;
    press('KeyC');
    down(2);
    expect(sent.pop()).toMatchObject({ type: 'move' });
    press('KeyX');
    expect(sent.pop()).toMatchObject({ type: 'attackMove', champions: true });
    release('KeyC');
    down(2);
    expect(sent.pop()).toMatchObject({ type: 'attack' });
  });

  it('stops, holds and shows off with one key each', () => {
    for (const code of ['KeyS', 'KeyH', 'KeyV']) press(code);
    expect(sent).toEqual([{ type: 'stop' }, { type: 'hold' }, { type: 'taunt' }]);
  });

  it('ignores left clicks on the interface, except on the minimap', () => {
    press('KeyA');
    down(0, {}, new FakeElement());
    expect(sent).toEqual([]);
    onMap = true;
    down(0, {}, new FakeElement());
    expect(sent.pop()).toMatchObject({ type: 'attackMove' });
  });
});

describe('pings', () => {
  it('are sent to the place where the wheel was opened', () => {
    move(100, 100);
    press('KeyG');
    move(180, 105);
    release('KeyG');
    expect(sent).toEqual([{ type: 'ping', ping: 'coming', x: 100, y: -100 }]);
    expect(done).toEqual(['open', 'closed']);
  });

  it('open with Alt and a click, and close without a ping on Escape', () => {
    down(0, { altKey: true });
    fire('pointerup', { button: 0 });
    expect(sent.pop()).toMatchObject({ ping: 'look' });
    down(0, { altKey: true });
    press('Escape');
    fire('pointerup', { button: 0 });
    expect(sent).toEqual([]);
  });
});

describe('windows', () => {
  it('get their keys, and the scoreboard closes when Tab is let go', () => {
    expect(press('Tab')).toBe(false);
    release('Tab');
    press('KeyP');
    press('Digit7');
    press('Escape');
    expect(done).toEqual(['score', 'scoreEnd', 'shop', 'choose0', 'menu']);
  });

  it('do not cast while the player writes in the search field', () => {
    const search = new FakeInput();
    expect(press('KeyQ', {}, search)).toBe(true);
    expect(press('KeyP', {}, search)).toBe(true);
    expect(sent).toEqual([]);
    press('Escape', {}, search);
    expect(search.blur).toHaveBeenCalled();
    expect(done).toEqual(['menu']);
  });

  it('still open while the game is paused, but nothing else happens', () => {
    controls.enabled = false;
    press('KeyQ');
    down(2);
    // Tab walks through the buttons of the menu.
    expect(press('Tab')).toBe(true);
    press('Escape');
    expect(sent).toEqual([]);
    expect(done).toEqual(['menu']);
  });

  it('let go of everything when the browser loses the focus', () => {
    press('Tab');
    press('KeyC');
    press('Space');
    fire('blur', {});
    expect(controls.championsOnly).toBe(false);
    expect(controls.centering).toBe(false);
    expect(done.at(-1)).toBe('scoreEnd');
  });
});
