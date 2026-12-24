import { addEffect, type EffectDef, findEffect } from '../../../sim/core/effects.ts';
import { setMark } from '../../../sim/core/marks.ts';
import { hypot } from '../../../sim/core/math.ts';
import { setMod, type Unit } from '../../../sim/core/unit.ts';
import type { World } from '../../../sim/core/world.ts';
import { MAX_LEVEL } from '../../../sim/systems/levels.ts';
import { reveal } from '../../../sim/systems/vision.ts';
import { insideZone } from '../../../sim/systems/zones.ts';

const values = { below: 0.4, radius: 15, apexRadius: 26, speed: 0.18, linger: 0.3 };

/** Visual name of the darkness of the ultimate. Everybody in it counts as wounded. */
export const DARK = 'kessrith.dark';

const glow: EffectDef = {
  id: 'kessrith.glow',
  values: {},
  onStart: (_world, unit) => setMark(unit, 'glow', 1),
  onEnd: (_world, unit) => setMark(unit, 'glow', 0),
};

/** Wounded champions glow for the hound, even through fog, and it runs faster toward them. */
export const guttering: EffectDef = {
  id: 'kessrith.guttering',
  values,
  onTick(world, unit, { key, state }) {
    if ((world.tick + unit.id) % 6 !== 0) return;
    const radius = unit.level >= MAX_LEVEL ? values.apexRadius : values.radius;
    let hunting = 0;
    for (const foe of world.units) {
      if (!foe.alive || foe.def.kind !== 'champion' || foe.team === unit.team) continue;
      const dx = foe.x - unit.x;
      const dy = foe.y - unit.y;
      const gap = hypot(dx, dy) || 1;
      if (gap > radius || !gutters(world, unit, foe)) continue;
      addEffect(world, foe, glow, { duration: values.linger, source: unit });
      if (unit.team !== 2) reveal(world, foe, unit.team, values.linger);
      if ((dx * Math.cos(unit.facing) + dy * Math.sin(unit.facing)) / gap > 0.6) hunting = 1;
    }
    if (hunting === (state.hunting ?? 0)) return;
    state.hunting = hunting;
    setMod(unit, key, hunting ? { percent: { moveSpeed: values.speed } } : null);
  },
};

/** Low on health, or caught in the dark. */
function gutters(world: World, unit: Unit, foe: Unit): boolean {
  if (foe.health < foe.stats.health * values.below) return true;
  return isInDark(world, unit, foe);
}

/** Inside of the darkness that this hound has spread. */
export function isInDark(world: World, unit: Unit, foe: Unit): boolean {
  return world.zones.some((zone) => zone.visual === DARK && zone.source === unit && insideZone(zone, foe));
}

export function isGlowing(foe: Unit): boolean {
  return findEffect(foe, glow.id) !== undefined;
}
