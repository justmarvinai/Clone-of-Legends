import type { DamageType } from '../systems/damage.ts';
import type { StatusKind } from '../systems/status.ts';
import type { PingKind, RejectReason } from './commands.ts';
import type { Slot, TeamId } from './constants.ts';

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
      /** Where it will strike. */
      x: number;
      y: number;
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
  | { type: 'taunt'; unit: number }
  | { type: 'levelUp'; unit: number; level: number }
  /** Gold for one champion. `from` is the unit it came from, 0 for passive sources. */
  | { type: 'gold'; unit: number; amount: number; x: number; y: number }
  /** A champion fell to champions. `helpers` are unit ids. `run` is the streak of the killer. */
  | {
      type: 'takedown';
      unit: number;
      victim: number;
      killer: number;
      helpers: number[];
      gold: number;
      run: number;
      ended: number;
      first: boolean;
    }
  | { type: 'shopping'; unit: number; done: 'buy' | 'sell' | 'undo'; item: string }
  | { type: 'refused'; unit: number; reason: RejectReason }
  | { type: 'crack'; unit: number; stage: number }
  /** A structure fell. `killer` is the unit id of the champion who gets the credit, or 0. */
  | { type: 'fallen'; unit: number; def: string; team: TeamId; lane: number; tier: number; killer: number }
  | { type: 'relit'; unit: number; team: TeamId; lane: number }
  | { type: 'ping'; unit: number; team: TeamId; ping: PingKind; x: number; y: number; target: number }
  /** News for everybody. */
  | { type: 'news'; news: NewsKind; team: TeamId; x: number; y: number; detail?: string }
  | { type: 'camp'; unit: number; camp: string }
  | { type: 'victory'; team: 0 | 1; surrender: boolean };

export type NewsKind =
  | 'start'
  | 'waves'
  | 'colossusUp'
  | 'colossusDown'
  | 'sigil'
  | 'siegebackUp'
  | 'siegebackDown'
  | 'eclipseSoon'
  | 'eclipseUp'
  | 'eclipseDown'
  | 'eclipseOver';
