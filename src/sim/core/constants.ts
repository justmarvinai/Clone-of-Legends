export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;

export const DAWN = 0;
export const DUSK = 1;
export const NEUTRAL = 2;
export type TeamId = 0 | 1 | 2;

export const SLOTS = ['Q', 'W', 'E', 'R', 'D', 'F'] as const;
export type Slot = (typeof SLOTS)[number];

/** Seconds a unit needs for a half turn. */
export const HALF_TURN_TIME = 0.08;
/** Fastest possible attack rate, in attacks per second. */
export const MAX_ATTACK_SPEED = 2.5;
/** A cast pressed this shortly before its cooldown ends is kept and fires on time. */
export const COOLDOWN_BUFFER = 0.2;
/** Scripted units (training units, monsters) decide this often per second. */
export const THINK_RATE = 8;

/** How far units see, by kind. */
export const SIGHT = { champion: 13, minion: 9, structure: 12, monster: 7, training: 0 } as const;
