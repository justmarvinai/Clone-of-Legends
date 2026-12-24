/** How well bots play. Levels differ in skill only: gold, stats and cooldowns are the same for everybody. */
import type { Rng } from '../sim/core/rng.ts';

export const LEVELS = ['novice', 'adept', 'veteran', 'master'] as const;
export type Level = (typeof LEVELS)[number];

export interface Skill {
  level: Level;
  /** Seconds before it reacts to something new: somebody who comes into view, a shot, a wind-up. */
  reaction: number;
  /** Aim error per unit of distance. */
  aimError: number;
  /** How well it leads a moving target, 0 to 1. */
  lead: number;
  /** Extra seconds between two abilities, at most. */
  pause: number;
  /** Share of dangerous shots and circles it notices in time. */
  dodge: number;
  /** Share of last hits it really tries to get. */
  lastHits: number;
  /** How exactly it knows the moment for a last hit, 0 to 1. */
  timing: number;
  /** Fights it takes: estimated chance from 0 to 1. Good players pick their fights, beginners are reckless. */
  nerve: number;
  /** How far its estimate of a fight can be off. */
  error: number;
  /** Share of the pauses between two attacks that it uses to step around. */
  kite: number;
  /** Seconds between two trades in the lane. Without a pause both would only hit each other and nobody would farm. */
  tradePause: number;
  /** 0 single abilities, 1 simple combos, 2 full combos with patience. */
  combos: 0 | 1 | 2;
  /** Remembers which abilities the enemy has used. */
  countsCooldowns: boolean;
  /** 0 stays in the lane, 1 answers fights, 2 rotates and prepares, 3 trades and punishes. */
  macro: 0 | 1 | 2 | 3;
  /** Fights below enemy towers: chance it asks for. Above 1 is never. */
  dive: number;
  /** How often it does something careless, 0 to 1. */
  slips: number;
  /** How often it takes a double for the real one, 0 to 1. */
  trusting: number;
}

export const SKILLS: Readonly<Record<Level, Skill>> = {
  novice: {
    level: 'novice',
    reaction: 0.55,
    aimError: 0.55,
    lead: 0,
    pause: 2,
    dodge: 0.1,
    lastHits: 0.72,
    timing: 0.45,
    nerve: 0.42,
    error: 0.2,
    kite: 0.1,
    tradePause: 20,
    combos: 0,
    countsCooldowns: false,
    macro: 0,
    dive: 2,
    slips: 0.5,
    trusting: 0.95,
  },
  adept: {
    level: 'adept',
    reaction: 0.38,
    aimError: 0.37,
    lead: 0.25,
    pause: 1.3,
    dodge: 0.2,
    lastHits: 0.86,
    timing: 0.62,
    nerve: 0.47,
    error: 0.1,
    kite: 0.3,
    tradePause: 15,
    combos: 1,
    countsCooldowns: false,
    macro: 1,
    dive: 0.86,
    slips: 0.2,
    trusting: 0.8,
  },
  veteran: {
    level: 'veteran',
    reaction: 0.3,
    aimError: 0.24,
    lead: 0.5,
    pause: 0.75,
    dodge: 0.34,
    lastHits: 0.93,
    timing: 0.75,
    nerve: 0.49,
    error: 0.08,
    kite: 0.55,
    tradePause: 11,
    combos: 2,
    countsCooldowns: false,
    macro: 2,
    dive: 0.8,
    slips: 0.1,
    trusting: 0.55,
  },
  master: {
    level: 'master',
    reaction: 0.2,
    aimError: 0.03,
    lead: 1,
    pause: 0.04,
    dodge: 0.8,
    lastHits: 1,
    timing: 1,
    nerve: 0.54,
    error: 0.02,
    kite: 1,
    tradePause: 11,
    combos: 2,
    countsCooldowns: true,
    macro: 3,
    dive: 0.76,
    slips: 0.01,
    trusting: 0.35,
  },
};

export function levelOf(name: string | null | undefined): Level {
  return LEVELS.find((level) => level === name) ?? 'adept';
}

/** Character of a bot. It shifts what it likes to do, never what it is able to do. */
export interface Temperament {
  name: 'cautious' | 'steady' | 'bold' | 'roaming';
  /** Added to the estimate of every fight. */
  courage: number;
  /** Health at which it leaves, added to the usual share. */
  care: number;
  /** Factor on everything that happens outside of the own lane. */
  wander: number;
}

const TEMPERAMENTS: readonly Temperament[] = [
  { name: 'cautious', courage: -0.05, care: 0.07, wander: 0.9 },
  { name: 'steady', courage: 0, care: 0, wander: 1 },
  { name: 'steady', courage: 0, care: 0, wander: 1 },
  { name: 'bold', courage: 0.05, care: -0.06, wander: 1 },
  { name: 'roaming', courage: 0.01, care: 0, wander: 1.3 },
];

export function pickTemperament(rng: Rng): Temperament {
  return TEMPERAMENTS[rng.int(TEMPERAMENTS.length)];
}
