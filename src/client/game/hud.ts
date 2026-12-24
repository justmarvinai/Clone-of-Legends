import { create } from 'zustand';
import type { Slot } from '../../sim/core/constants.ts';
import type { BenchmarkState, LevelResult } from './benchmark.ts';
import type { PerfReport } from './meter.ts';

export interface HudAbility {
  slot: Slot;
  rank: number;
  remaining: number;
  duration: number;
  mana: number;
  usable: boolean;
}

export interface HudState {
  ready: boolean;
  /** Share of the files that are loaded. */
  loading: number;
  paused: boolean;
  /** Index of the own champion in the content. */
  hero: number;
  health: number;
  maxHealth: number;
  shield: number;
  mana: number;
  maxMana: number;
  level: number;
  /** Passive gauge, 0 to 1. */
  gauge: number;
  range: number;
  moveSpeed: number;
  attacksPerSecond: number;
  alive: boolean;
  /** Conditions of the own champion, see `FLAG`. */
  flags: number;
  /** Running channel, for example the way home. */
  channel: { slot: Slot; progress: number } | null;
  abilities: HudAbility[];
  /** Damage per second over the last seconds of fighting. */
  dps: number;
  lastHit: number;
  notice: { text: string; at: number } | null;
  perf: (PerfReport & { gpuMs: number | null; scale: number }) | null;
  /** Running performance test. */
  benchmark: BenchmarkState | null;
  /** Finished performance test and its text version. */
  results: LevelResult[] | null;
  report: string;
  /** Ability whose range is previewed because the mouse rests on its button. */
  previewSlot: Slot | null;
  /** Middle of the open ping wheel on the screen. */
  wheel: { x: number; y: number } | null;
}

export const useHud = create<HudState>(() => ({
  ready: false,
  loading: 0,
  paused: false,
  hero: 0,
  health: 0,
  maxHealth: 1,
  shield: 0,
  mana: 0,
  maxMana: 1,
  level: 1,
  gauge: 0,
  range: 0,
  moveSpeed: 0,
  attacksPerSecond: 0,
  alive: true,
  flags: 0,
  channel: null,
  abilities: [],
  dps: 0,
  lastHit: 0,
  notice: null,
  perf: null,
  benchmark: null,
  results: null,
  report: '',
  previewSlot: null,
  wheel: null,
}));

/** Damage per second, counted from the first to the last hit of the current fight. */
export class DamageMeter {
  private readonly hits: { at: number; amount: number }[] = [];
  lastHit = 0;

  add(at: number, amount: number): void {
    if (this.hits.length > 0 && at - this.hits[this.hits.length - 1].at > 3) this.hits.length = 0;
    this.hits.push({ at, amount });
    while (at - this.hits[0].at > 8) this.hits.shift();
    this.lastHit = amount;
  }

  dps(now: number): number {
    if (this.hits.length < 2 || now - this.hits[this.hits.length - 1].at > 5) return 0;
    let sum = 0;
    // The first hit opens the interval, so it does not count as output of it.
    for (let i = 1; i < this.hits.length; i++) sum += this.hits[i].amount;
    return sum / Math.max(1, this.hits[this.hits.length - 1].at - this.hits[0].at);
  }
}
