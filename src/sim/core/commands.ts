import type { Slot } from './constants.ts';

/** Everything a player or a bot can ask a unit to do. There is no other way to act. */
export type Command =
  | { type: 'move'; x: number; y: number }
  | { type: 'attack'; target: number }
  | { type: 'attackMove'; x: number; y: number }
  | { type: 'stop' }
  | { type: 'hold' }
  | { type: 'cast'; slot: Slot; x: number; y: number };

/** Switches of the training ground. Not available to bots and not part of normal matches. */
export type TrainingCommand =
  | { type: 'setLevel'; level: number }
  | { type: 'noCooldowns'; on: boolean }
  | { type: 'freeMana'; on: boolean }
  | { type: 'resetUnits' };

export type RejectReason = 'cooldown' | 'mana' | 'locked' | 'controlled' | 'grounded';
