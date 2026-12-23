/** How well a bot plays. More levels follow with M4. */
export interface Skill {
  /** Seconds before it reacts to somebody who just came into view. */
  reaction: number;
  /** Aim error per unit of distance. */
  aimError: number;
  /** How well it leads a moving target, 0 to 1. */
  lead: number;
  /** Extra seconds between two abilities, at most. */
  pause: number;
  /** Share of last hits it really tries to get. */
  lastHits: number;
  /** Fights it takes: estimated chance from 0 to 1. */
  nerve: number;
}

export const STEADY: Skill = {
  reaction: 0.35,
  aimError: 0.09,
  lead: 0.75,
  pause: 0.5,
  lastHits: 0.75,
  nerve: 0.5,
};
