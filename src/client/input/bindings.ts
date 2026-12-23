import type { Slot } from '../../sim/core/constants.ts';

export type Action =
  | { type: 'cast'; slot: Slot }
  | { type: 'aimAttack' | 'quickAttack' | 'stop' | 'hold' | 'center' | 'lock' | 'overlay' | 'menu' }
  | { type: 'scroll'; x: number; y: number };

/**
 * Physical keys, so the hand position is the same on every keyboard layout. Y and Z swap places on
 * German keyboards, therefore both lock the camera.
 */
export const bindings: Record<string, Action> = {
  KeyQ: { type: 'cast', slot: 'Q' },
  KeyW: { type: 'cast', slot: 'W' },
  KeyE: { type: 'cast', slot: 'E' },
  KeyR: { type: 'cast', slot: 'R' },
  KeyD: { type: 'cast', slot: 'D' },
  KeyA: { type: 'aimAttack' },
  KeyX: { type: 'quickAttack' },
  KeyS: { type: 'stop' },
  KeyH: { type: 'hold' },
  Space: { type: 'center' },
  KeyY: { type: 'lock' },
  KeyZ: { type: 'lock' },
  F2: { type: 'overlay' },
  Escape: { type: 'menu' },
  ArrowLeft: { type: 'scroll', x: -1, y: 0 },
  ArrowRight: { type: 'scroll', x: 1, y: 0 },
  ArrowUp: { type: 'scroll', x: 0, y: 1 },
  ArrowDown: { type: 'scroll', x: 0, y: -1 },
};
