import type { AbilityDef } from '../../sim/core/defs.ts';
import { blink as blinkTo } from '../../sim/systems/motion.ts';

/** Short teleport. Not a movement ability in the sense of grounding rules, but blocked by hard control. */
export const blink: AbilityDef = {
  id: 'talisman.blink',
  targeting: { shape: 'circle', range: 'range', radius: 'marker' },
  maxRank: 1,
  cooldown: [240],
  mana: [0],
  windup: 0,
  values: { range: [4.8], marker: [0.75] },
  onRelease({ world, caster, x, y }) {
    blinkTo(world, caster, x, y);
  },
};
