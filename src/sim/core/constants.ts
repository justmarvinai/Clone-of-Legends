export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;

export const DAWN = 0;
export const DUSK = 1;
export const NEUTRAL = 2;
export type TeamId = 0 | 1 | 2;

/** Abilities, two Talismans, six item slots, the Lantern and the way home. */
export const SLOTS = ['Q', 'W', 'E', 'R', 'D', 'F', '1', '2', '3', '4', '5', '6', 'L', 'B'] as const;
export type Slot = (typeof SLOTS)[number];
/** Slots of the six items, in order. */
export const ITEM_KEYS = ['1', '2', '3', '4', '5', '6'] as const;

/** Seconds a unit needs for a half turn. */
export const HALF_TURN_TIME = 0.08;
/** Fastest possible attack rate, in attacks per second. */
export const MAX_ATTACK_SPEED = 2.5;
/** A cast pressed this shortly before its cooldown ends is kept and fires on time. */
export const COOLDOWN_BUFFER = 0.2;
/** Scripted units (training units, monsters) decide this often per second. */
export const THINK_RATE = 8;

/** How far units see, by kind. */
export const SIGHT = { champion: 13, minion: 9, structure: 12, monster: 9, ward: 9, training: 0 } as const;
