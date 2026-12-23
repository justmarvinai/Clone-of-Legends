import type { Slot } from '../../sim/core/constants.ts';

export type Action =
  | { type: 'cast'; slot: Slot }
  | {
      type:
        | 'aimAttack'
        | 'quickAttack'
        | 'stop'
        | 'hold'
        | 'taunt'
        | 'center'
        | 'lock'
        | 'overlay'
        | 'menu'
        | 'shop'
        | 'score'
        /** Held down, only champions can be hit by clicks and attack-moves. */
        | 'champions'
        | 'ping';
    }
  /** Takes one of the two offered Sigils. */
  | { type: 'choose'; index: 0 | 1 }
  | { type: 'scroll'; x: number; y: number };

interface Binding {
  action: Action;
  /** Physical keys, so the hand position is the same on every keyboard layout. */
  keys: readonly string[];
}

const cast = (slot: Slot, key: string): Binding => ({ action: { type: 'cast', slot }, keys: [key] });

/** Everything that has a key, by the name under which the settings remember a change. */
export const actions = {
  castQ: cast('Q', 'KeyQ'),
  castW: cast('W', 'KeyW'),
  castE: cast('E', 'KeyE'),
  castR: cast('R', 'KeyR'),
  castD: cast('D', 'KeyD'),
  castF: cast('F', 'KeyF'),
  item1: cast('1', 'Digit1'),
  item2: cast('2', 'Digit2'),
  item3: cast('3', 'Digit3'),
  item4: cast('4', 'Digit4'),
  item5: cast('5', 'Digit5'),
  item6: cast('6', 'Digit6'),
  lantern: cast('L', 'KeyT'),
  recall: cast('B', 'KeyB'),
  aimAttack: { action: { type: 'aimAttack' }, keys: ['KeyA'] },
  quickAttack: { action: { type: 'quickAttack' }, keys: ['KeyX'] },
  champions: { action: { type: 'champions' }, keys: ['KeyC', 'Backquote'] },
  stop: { action: { type: 'stop' }, keys: ['KeyS'] },
  hold: { action: { type: 'hold' }, keys: ['KeyH'] },
  taunt: { action: { type: 'taunt' }, keys: ['KeyV'] },
  shop: { action: { type: 'shop' }, keys: ['KeyP'] },
  score: { action: { type: 'score' }, keys: ['Tab'] },
  ping: { action: { type: 'ping' }, keys: ['KeyG'] },
  chooseFirst: { action: { type: 'choose', index: 0 }, keys: ['Digit7'] },
  chooseSecond: { action: { type: 'choose', index: 1 }, keys: ['Digit8'] },
  center: { action: { type: 'center' }, keys: ['Space'] },
  // Y and Z swap places on German keyboards, therefore both lock the camera.
  lock: { action: { type: 'lock' }, keys: ['KeyY', 'KeyZ'] },
  scrollLeft: { action: { type: 'scroll', x: -1, y: 0 }, keys: ['ArrowLeft'] },
  scrollRight: { action: { type: 'scroll', x: 1, y: 0 }, keys: ['ArrowRight'] },
  scrollUp: { action: { type: 'scroll', x: 0, y: 1 }, keys: ['ArrowUp'] },
  scrollDown: { action: { type: 'scroll', x: 0, y: -1 }, keys: ['ArrowDown'] },
  overlay: { action: { type: 'overlay' }, keys: ['F2'] },
  menu: { action: { type: 'menu' }, keys: ['Escape'] },
} satisfies Record<string, Binding>;

export type ActionName = keyof typeof actions;
/** Keys the player has changed. */
export type OwnKeys = Partial<Record<ActionName, string>>;

/** Keys that always keep their meaning. */
export const FIXED: readonly ActionName[] = ['menu', 'scrollLeft', 'scrollRight', 'scrollUp', 'scrollDown'];

export function keysOf(name: ActionName, own: OwnKeys): readonly string[] {
  const changed = own[name];
  if (changed) return [changed];
  // A key that was given to something else is gone from here.
  const taken = Object.values(own);
  return actions[name].keys.filter((key) => !taken.includes(key));
}

/** Which key does what. */
export function bindingsOf(own: OwnKeys): Record<string, Action> {
  const table: Record<string, Action> = {};
  for (const name of Object.keys(actions) as ActionName[]) {
    for (const key of keysOf(name, own)) table[key] = actions[name].action;
  }
  return table;
}

/** Gives an action a new key. Whoever had it gets the old one in exchange, so nothing ends up without a key. */
export function rebind(own: OwnKeys, name: ActionName, key: string): OwnKeys {
  if (FIXED.includes(name) || FIXED.some((fixed) => actions[fixed].keys.some((taken) => taken === key))) {
    return own;
  }
  const next: OwnKeys = { ...own };
  const old = keysOf(name, own)[0];
  const owner = (Object.keys(actions) as ActionName[]).find(
    (other) => other !== name && keysOf(other, own).includes(key),
  );
  if (owner && old) next[owner] = old;
  next[name] = key;
  for (const other of Object.keys(next) as ActionName[]) {
    const { keys } = actions[other];
    if (keys.length === 1 && next[other] === keys[0]) delete next[other];
  }
  return next;
}

const NAMES: Record<string, string> = {
  Space: 'Space',
  Escape: 'Esc',
  Backquote: '`',
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ShiftLeft: 'Shift',
  ControlLeft: 'Ctrl',
  AltLeft: 'Alt',
};

let layout: ReadonlyMap<string, string> | null = null;

/** Asks the browser which letters are printed on the keys. Not every browser tells. */
export async function readLayout(): Promise<void> {
  const { keyboard } = navigator as Navigator & {
    keyboard?: { getLayoutMap?: () => Promise<ReadonlyMap<string, string>> };
  };
  layout = (await keyboard?.getLayoutMap?.().catch(() => null)) ?? null;
}

/** What is printed on a key. */
export function keyName(code: string | undefined): string {
  if (!code) return '–';
  const printed = layout?.get(code);
  if (printed && printed.trim() !== '') return printed.toUpperCase();
  return NAMES[code] ?? code.replace(/^(Key|Digit|Numpad)/, '');
}
