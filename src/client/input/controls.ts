import type { Command, PingKind } from '../../sim/core/commands.ts';
import type { Slot } from '../../sim/core/constants.ts';
import type { CastMode } from '../app/settings.ts';
import type { ScrollInput } from '../render/camera.ts';
import type { Action } from './bindings.ts';
import { pingFor } from './pings.ts';

export type Aim = { kind: 'cast'; slot: Slot; key: string } | { kind: 'attack' } | null;

/** Things the interface does, not the champion. */
export type UiAction = 'lock' | 'overlay' | 'menu' | 'shop' | 'score' | 'scoreEnd';

export interface ControlTarget {
  bindings(): Readonly<Record<string, Action>>;
  /** Sends a command. `at` is the time of the key press or click. */
  send(command: Command, at: number): void;
  /** Place under the cursor, on the ground or on the minimap. */
  ground(): { x: number; y: number };
  /** The cursor is on the minimap. */
  onMap(): boolean;
  /** Enemy under the cursor, 0 for none. */
  hovered(championsOnly: boolean): number;
  /** Whether the ability can be aimed at all. Self-cast and locked abilities fire directly. */
  aimable(slot: Slot): boolean;
  /** A skill point can go there right now. */
  learnable(slot: Slot): boolean;
  mark(x: number, y: number, attack: boolean): void;
  castMode(): CastMode;
  action(type: UiAction): void;
  choose(index: 0 | 1): void;
  /** Shows the ping wheel at a place on the screen, null hides it. */
  wheel(at: { x: number; y: number } | null): void;
  zoom(steps: number): void;
  drag(dx: number, dy: number): void;
}

/** While the right button is held, the move order is refreshed this often. */
const HOLD_INTERVAL = 90;
const BASIC = new Set<Slot>(['Q', 'W', 'E', 'R']);

interface Ping {
  /** Key that opened the wheel, empty for the mouse. */
  key: string;
  screenX: number;
  screenY: number;
  x: number;
  y: number;
}

/** Mouse and keyboard to commands. Knows nothing about rendering or the simulation. */
export class Controls {
  aim: Aim = null;
  centering = false;
  /** Only champions can be hit while the key is held. */
  championsOnly = false;
  readonly scroll: ScrollInput = { x: 0, y: 0, pointerX: 0, pointerY: 0, pointerInside: false };
  private readonly held = new Set<string>();
  private readonly target: ControlTarget;
  private readonly surface: HTMLElement;
  private readonly abort = new AbortController();
  private ping: Ping | null = null;
  private moving = false;
  private dragging = false;
  private lastMoveAt = 0;
  enabled = true;

  constructor(surface: HTMLElement, target: ControlTarget) {
    this.surface = surface;
    this.target = target;
    const options = { signal: this.abort.signal };
    window.addEventListener('pointerdown', (event) => this.pointerDown(event), options);
    window.addEventListener('pointermove', (event) => this.pointerMove(event), options);
    window.addEventListener('pointerup', (event) => this.pointerUp(event), options);
    document.addEventListener('pointerleave', () => this.setInside(false), options);
    document.addEventListener('pointerenter', () => this.setInside(true), options);
    window.addEventListener('contextmenu', (event) => event.preventDefault(), options);
    surface.addEventListener('wheel', (event) => this.wheel(event), { ...options, passive: false });
    window.addEventListener('keydown', (event) => this.keyDown(event), options);
    window.addEventListener('keyup', (event) => this.keyUp(event), options);
    window.addEventListener('blur', () => this.releaseAll(), options);
  }

  dispose(): void {
    this.abort.abort();
  }

  private setInside(inside: boolean): void {
    this.scroll.pointerInside = inside;
  }

  releaseAll(): void {
    this.held.clear();
    this.moving = false;
    this.dragging = false;
    this.centering = false;
    this.championsOnly = false;
    this.aim = null;
    this.endPing(false, 0);
    this.target.action('scoreEnd');
    this.updateScroll();
  }

  private pointerMove(event: PointerEvent): void {
    const { scroll } = this;
    if (this.dragging) this.target.drag(event.clientX - scroll.pointerX, event.clientY - scroll.pointerY);
    scroll.pointerX = event.clientX;
    scroll.pointerY = event.clientY;
    scroll.pointerInside = true;
  }

  private pointerDown(event: PointerEvent): void {
    if (!this.enabled) return;
    const onSurface = event.target === this.surface;
    this.pointerMove(event);
    if (onSurface) this.surface.setPointerCapture(event.pointerId);
    if (event.button === 1 && onSurface) {
      event.preventDefault();
      this.dragging = true;
    } else if (event.button === 2) {
      // Right clicks work on top of the HUD too: walking must never fail because a button is in the way.
      const owner = event.target instanceof Element ? event.target.closest('[data-own-clicks]') : null;
      if (owner) return;
      if (this.aim?.kind === 'cast') this.aim = null;
      else this.order(event.timeStamp);
    } else if (event.button === 0 && (onSurface || this.target.onMap())) {
      if (event.altKey) this.startPing('');
      else this.confirmAim(event.timeStamp);
    }
  }

  private pointerUp(event: PointerEvent): void {
    if (event.button === 1) this.dragging = false;
    if (event.button === 2) this.moving = false;
    if (event.button === 0 && this.ping?.key === '') this.endPing(true, event.timeStamp);
  }

  /** Right click: attack the enemy under the cursor, otherwise walk. */
  private order(at: number): void {
    this.aim = null;
    const { x, y } = this.target.ground();
    const enemy = this.target.hovered(this.championsOnly);
    if (enemy) {
      this.target.send({ type: 'attack', target: enemy }, at);
      this.target.mark(x, y, true);
      return;
    }
    this.target.send({ type: 'move', x, y }, at);
    this.target.mark(x, y, false);
    this.moving = true;
    this.lastMoveAt = at;
  }

  /** Left click while aiming. Returns whether there was something to confirm. */
  confirmAim(at: number): boolean {
    const { aim } = this;
    if (!aim) return false;
    this.aim = null;
    if (aim.kind === 'attack') this.attackMove(at);
    else this.cast(aim.slot, at);
    return true;
  }

  /** Click on a button of the interface instead of its key. */
  press(slot: Slot, at: number): void {
    if (!this.enabled) return;
    if (this.target.aimable(slot)) this.aim = { kind: 'cast', slot, key: '' };
    else this.cast(slot, at);
  }

  private attackMove(at: number): void {
    const { x, y } = this.target.ground();
    const enemy = this.target.hovered(this.championsOnly);
    if (enemy) this.target.send({ type: 'attack', target: enemy }, at);
    else {
      const champions = this.championsOnly || undefined;
      this.target.send({ type: 'attackMove', x, y, champions }, at);
    }
    this.target.mark(x, y, true);
  }

  private cast(slot: Slot, at: number): void {
    const { x, y } = this.target.ground();
    const target = this.target.hovered(this.championsOnly) || undefined;
    this.target.send({ type: 'cast', slot, x, y, target }, at);
  }

  private wheel(event: WheelEvent): void {
    event.preventDefault();
    this.target.zoom(Math.sign(event.deltaY));
  }

  private startPing(key: string): void {
    const { x, y } = this.target.ground();
    const { pointerX: screenX, pointerY: screenY } = this.scroll;
    this.ping = { key, screenX, screenY, x, y };
    this.target.wheel({ x: screenX, y: screenY });
  }

  private endPing(sending: boolean, at: number): void {
    const { ping, scroll } = this;
    if (!ping) return;
    this.ping = null;
    this.target.wheel(null);
    if (!sending) return;
    const kind: PingKind = pingFor(scroll.pointerX - ping.screenX, scroll.pointerY - ping.screenY);
    this.target.send({ type: 'ping', ping: kind, x: ping.x, y: ping.y }, at);
  }

  private keyDown(event: KeyboardEvent): void {
    const action = this.target.bindings()[event.code];
    if (!action) return;
    const field = event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement;
    if (field) {
      const writing = event.target.type === 'search' || event.target.type === 'text';
      // Letters belong to the search field.
      if (writing && action.type !== 'menu') return;
      if (action.type !== 'menu' || writing) event.target.blur();
    }
    if (action.type === 'cast' && BASIC.has(action.slot) && (event.shiftKey || event.ctrlKey)) {
      // Never let the browser reload the page in the middle of a fight.
      event.preventDefault();
      if (this.enabled && !event.repeat && this.target.learnable(action.slot)) {
        this.target.send({ type: 'skill', slot: action.slot }, event.timeStamp);
        return;
      }
      if (event.ctrlKey) return;
    }
    // While a menu covers the game, Tab and all other keys belong to it.
    if (!this.enabled && action.type !== 'menu') return;
    // Other browser shortcuts stay untouched.
    if (event.ctrlKey || event.metaKey || (event.altKey && action.type !== 'ping')) return;
    event.preventDefault();
    if (event.repeat) return;
    this.held.add(event.code);
    if (action.type === 'menu') {
      if (this.ping) this.endPing(false, 0);
      else if (this.aim) this.aim = null;
      else this.target.action('menu');
      return;
    }
    this.perform(action, event.code, event.timeStamp);
  }

  private perform(action: Action, code: string, at: number): void {
    switch (action.type) {
      case 'cast': {
        const mode = this.target.castMode();
        if (mode === 'quick' || !this.target.aimable(action.slot)) this.cast(action.slot, at);
        else this.aim = { kind: 'cast', slot: action.slot, key: code };
        break;
      }
      case 'aimAttack':
        this.aim = { kind: 'attack' };
        break;
      case 'quickAttack':
        this.aim = null;
        this.attackMove(at);
        break;
      case 'stop':
      case 'hold':
      case 'taunt':
        this.aim = null;
        this.target.send({ type: action.type }, at);
        break;
      case 'center':
        this.centering = true;
        break;
      case 'champions':
        this.championsOnly = true;
        break;
      case 'ping':
        this.startPing(code);
        break;
      case 'choose':
        this.target.choose(action.index);
        break;
      case 'scroll':
        this.updateScroll();
        break;
      case 'lock':
      case 'overlay':
      case 'shop':
      case 'score':
        this.target.action(action.type);
        break;
    }
  }

  private keyUp(event: KeyboardEvent): void {
    this.held.delete(event.code);
    const bindings = this.target.bindings();
    const action = bindings[event.code];
    if (!action) return;
    if (action.type === 'center') this.centering = false;
    if (action.type === 'scroll') this.updateScroll();
    if (action.type === 'score') this.target.action('scoreEnd');
    if (action.type === 'champions') {
      this.championsOnly = [...this.held].some((code) => bindings[code]?.type === 'champions');
    }
    if (this.ping?.key === event.code) this.endPing(true, event.timeStamp);
    if (action.type !== 'cast' || this.aim?.kind !== 'cast' || this.aim.key !== event.code) return;
    if (this.target.castMode() === 'release') this.confirmAim(event.timeStamp);
  }

  private updateScroll(): void {
    this.scroll.x = 0;
    this.scroll.y = 0;
    const bindings = this.target.bindings();
    for (const code of this.held) {
      const action = bindings[code];
      if (action?.type !== 'scroll') continue;
      this.scroll.x += action.x;
      this.scroll.y += action.y;
    }
  }

  /** Repeats the move order while the right button stays down. */
  update(now: number): void {
    if (!this.moving || now - this.lastMoveAt < HOLD_INTERVAL) return;
    this.lastMoveAt = now;
    const { x, y } = this.target.ground();
    this.target.send({ type: 'move', x, y }, now);
  }
}
