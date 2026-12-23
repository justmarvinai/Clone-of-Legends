import type { Slot } from './constants.ts';

/** Everything a player or a bot can ask a unit to do. There is no other way to act. */
export type Command =
  | { type: 'move'; x: number; y: number }
  | { type: 'attack'; target: number }
  /** `champions`: only champions count as targets on the way. */
  | { type: 'attackMove'; x: number; y: number; champions?: boolean }
  | { type: 'stop' }
  | { type: 'hold' }
  /** Stops and shows off. Has no effect on the match. */
  | { type: 'taunt' }
  | { type: 'cast'; slot: Slot; x: number; y: number; target?: number }
  | { type: 'skill'; slot: Slot }
  | { type: 'buy'; item: string }
  | { type: 'sell'; index: number }
  | { type: 'swap'; from: number; to: number }
  | { type: 'undo' }
  | { type: 'ping'; ping: PingKind; x: number; y: number; target?: number }
  /** Picks one of the offered Sigils. */
  | { type: 'choose'; sigil: string }
  | { type: 'surrender' };

export type PingKind = 'look' | 'danger' | 'coming' | 'help' | 'missing';

/** Switches of the training ground. Not available to bots and not part of normal matches. */
export type TrainingCommand =
  | { type: 'setLevel'; level: number }
  | { type: 'noCooldowns'; on: boolean }
  | { type: 'freeMana'; on: boolean }
  | { type: 'resetUnits' };

export type RejectReason =
  | 'cooldown'
  | 'mana'
  | 'locked'
  | 'controlled'
  | 'grounded'
  | 'target'
  | 'range'
  | 'place'
  | 'empty'
  | 'gold'
  | 'shop'
  | 'full'
  | 'unique';
