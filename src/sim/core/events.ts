import type { DamageType } from '../systems/damage.ts';
import type { StatusKind } from '../systems/status.ts';
import type { RejectReason } from './commands.ts';
import type { Slot } from './constants.ts';

/** Moments that happened during a tick. Effects, sound and interface feedback hang off these. */
export type SimEvent =
  | { type: 'attackStart'; unit: number; target: number; windup: number }
  | { type: 'attackCancel'; unit: number }
  | { type: 'attackLaunch'; unit: number; target: number }
  | {
      type: 'castStart';
      unit: number;
      slot: Slot;
      ability: string;
      dirX: number;
      dirY: number;
      windup: number;
    }
  | {
      type: 'castRelease';
      unit: number;
      slot: Slot;
      ability: string;
      x: number;
      y: number;
      dirX: number;
      dirY: number;
    }
  | { type: 'castCancel'; unit: number; slot: Slot }
  | { type: 'castRejected'; unit: number; slot: Slot; reason: RejectReason }
  | {
      type: 'damage';
      source: number;
      target: number;
      amount: number;
      damageType: DamageType;
      crit: boolean;
      visual: string;
      x: number;
      y: number;
      dirX: number;
      dirY: number;
    }
  | { type: 'heal'; target: number; amount: number }
  | { type: 'death'; unit: number; killer: number; x: number; y: number }
  | { type: 'spawn'; unit: number }
  | { type: 'status'; unit: number; kind: StatusKind; duration: number }
  | { type: 'dash'; unit: number; fromX: number; fromY: number; toX: number; toY: number; duration: number }
  | { type: 'blink'; unit: number; fromX: number; fromY: number; toX: number; toY: number }
  | { type: 'zone'; zone: number; visual: string; x: number; y: number; radius: number; duration: number }
  /** Something that happens at once in an area: a shockwave, a ring, a blow. */
  | {
      type: 'burst';
      unit: number;
      visual: string;
      x: number;
      y: number;
      dirX: number;
      dirY: number;
      radius: number;
    }
  | { type: 'levelUp'; unit: number; level: number };
