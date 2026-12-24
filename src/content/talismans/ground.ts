import { boost, effectDamage } from '../../sim/abilities/blocks.ts';
import type { AbilityDef } from '../../sim/core/defs.ts';
import { hypot, segmentDistance } from '../../sim/core/math.ts';
import { canStrike, type Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';
import { createZone, insideZone } from '../../sim/systems/zones.ts';

/** For three seconds the ground burns wherever the champion walks. */
export const cinderTrail: AbilityDef = {
  id: 'talisman.cinder_trail',
  targeting: { shape: 'self' },
  maxRank: 1,
  cooldown: [180],
  mana: [0],
  windup: 0,
  values: {
    duration: [3],
    step: [1.3],
    radius: [1.5],
    burnTime: [3.5],
    damage: [16],
    perLevel: [4.5],
    every: [0.5],
    speed: [0.22],
  },
  onRelease({ world, caster, value }) {
    const until = world.time + value('duration');
    const every = value('every');
    const perHit = (value('damage') + value('perLevel') * caster.level) * every;
    // One table for the whole trail, so that crossing patches does not burn twice.
    const burnt = new Map<number, number>();
    let lastX = Infinity;
    let lastY = Infinity;
    boost(world, caster, 'cinder.speed', { percent: { moveSpeed: value('speed') } }, value('duration'));
    const drop = () => {
      if (!caster.alive || world.time > until) return;
      if (hypot(caster.x - lastX, caster.y - lastY) >= value('step')) {
        lastX = caster.x;
        lastY = caster.y;
        createZone(world, caster, {
          visual: 'talisman.cinder',
          x: lastX,
          y: lastY,
          radius: value('radius'),
          duration: value('burnTime'),
          tick: (w, zone) => {
            for (const unit of w.units) {
              if (!canStrike(caster, unit) || !insideZone(zone, unit)) continue;
              if (w.time - (burnt.get(unit.id) ?? -1e9) < every) continue;
              burnt.set(unit.id, w.time);
              effectDamage(w, caster, unit, {
                amount: perHit,
                type: 'magic',
                visual: 'effect.burn',
                area: true,
              });
            }
          },
        });
      }
      world.later(0.1, drop);
    };
    drop();
  },
};

/** A lane of wind. Every friend in it runs faster, enemies get nothing. */
export const slipstream: AbilityDef = {
  id: 'talisman.slipstream',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 1,
  cooldown: [180],
  mana: [0],
  windup: 0,
  values: { range: [16], width: [4.4], duration: [6], speed: [0.32], linger: [0.6] },
  onRelease({ world, caster, dirX, dirY, value }) {
    const range = value('range');
    const { x, y } = caster;
    const mod = { percent: { moveSpeed: value('speed') } };
    const half = value('width') / 2;
    const isInLane = (unit: Unit) =>
      segmentDistance(unit.x, unit.y, x, y, x + dirX * range, y + dirY * range) <= half + unit.def.radius;
    const blow = (w: World) => {
      if (w.tick % 6 !== 0) return;
      for (const unit of w.units) {
        if (unit.alive && unit.team === caster.team && unit.def.kind === 'champion' && isInLane(unit)) {
          boost(w, unit, 'slipstream', mod, value('linger'), caster);
        }
      }
    };
    // Three discs draw the lane, the first one also does the work.
    for (const share of [0.15, 0.5, 0.85]) {
      createZone(world, caster, {
        visual: 'talisman.slipstream',
        x: x + dirX * range * share,
        y: y + dirY * range * share,
        radius: range / 5,
        duration: value('duration'),
        tick: share === 0.15 ? blow : undefined,
      });
    }
  },
};
