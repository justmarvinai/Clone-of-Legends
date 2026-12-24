import type { AbilityDef } from '../../sim/core/defs.ts';
import { hypot } from '../../sim/core/math.ts';
import type { Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';
import { blink } from '../../sim/systems/motion.ts';
import { createZone, insideZone } from '../../sim/systems/zones.ts';

/** The own structure closest to a place. */
function closestTower(world: World, unit: Unit, x: number, y: number): Unit | null {
  let best: Unit | null = null;
  let bestGap = Infinity;
  for (const other of world.units) {
    if (other.team !== unit.team || other.def.kind !== 'structure' || !other.alive) continue;
    const gap = hypot(other.x - x, other.y - y);
    if (gap < bestGap) {
      bestGap = gap;
      best = other;
    }
  }
  return best;
}

/** Opens a door to an own tower. For five seconds the whole team can step through it, both ways. */
export const waygate: AbilityDef = {
  id: 'talisman.waygate',
  targeting: { shape: 'self' },
  maxRank: 1,
  cooldown: [270],
  mana: [0],
  windup: 2.5,
  channel: true,
  values: { duration: [5], radius: [1.3], ahead: [2.2], pause: [2.5] },
  whyNot(world, unit) {
    return closestTower(world, unit, unit.x, unit.y) ? null : 'place';
  },
  onStart({ caster, x, y }) {
    // The door leads to the tower closest to the cursor, wherever that is on the map.
    caster.memory.gateX = x;
    caster.memory.gateY = y;
  },
  onRelease({ world, caster, value }) {
    const tower = closestTower(world, caster, caster.memory.gateX, caster.memory.gateY);
    if (!tower) return;
    const toMiddle = Math.atan2(-tower.y, -tower.x);
    const far = { x: 0, y: 0 };
    const gap = tower.def.radius + value('ahead');
    world.grid.nearestWalkable(
      tower.x + Math.cos(toMiddle) * gap,
      tower.y + Math.sin(toMiddle) * gap,
      1.2,
      far,
    );
    const near = { x: caster.x, y: caster.y };
    const passed = new Map<number, number>();
    const pause = value('pause');
    const door = (from: { x: number; y: number }, to: { x: number; y: number }) =>
      createZone(world, caster, {
        visual: 'talisman.waygate',
        ...from,
        radius: value('radius'),
        duration: value('duration'),
        tick: (w, zone) => {
          for (const unit of w.units) {
            if (unit.team !== caster.team || unit.def.kind !== 'champion' || !unit.alive || unit.motion)
              continue;
            if (!insideZone(zone, unit) || w.time - (passed.get(unit.id) ?? -1e9) < pause) continue;
            passed.set(unit.id, w.time);
            blink(w, unit, to.x, to.y);
          }
        },
      });
    door(near, far);
    door(far, near);
    // The one who opens it goes first.
    passed.set(caster.id, world.time);
    blink(world, caster, far.x, far.y);
  },
};
