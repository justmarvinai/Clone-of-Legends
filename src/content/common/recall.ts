import type { AbilityDef } from '../../sim/core/defs.ts';
import { blink } from '../../sim/systems/motion.ts';

/** The way home: stand still for a while, then stand on the own Hearth. */
export const recall: AbilityDef = {
  id: 'common.recall',
  targeting: { shape: 'self' },
  maxRank: 1,
  cooldown: [1],
  mana: [0],
  windup: 7,
  channel: true,
  values: { eclipseTime: [4] },
  onStart({ world, caster, value }) {
    const team = caster.team === 2 ? undefined : world.match?.teams[caster.team];
    if (caster.cast && team && team.eclipseUntil > world.time) {
      caster.cast.releaseAt = world.time + value('eclipseTime');
    }
  },
  onRelease({ world, caster }) {
    const home = world.map.match?.hearths[caster.team === 1 ? 1 : 0] ?? world.map.start;
    blink(world, caster, home.x + 2, home.y + (caster.id % 5) - 2);
    caster.order = 'idle';
    caster.walking = false;
  },
};
