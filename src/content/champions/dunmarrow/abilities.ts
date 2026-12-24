import {
  abilityDamage,
  boost,
  burst,
  enemiesInCircle,
  enemiesOnLine,
} from '../../../sim/abilities/blocks.ts';
import type { AbilityDef } from '../../../sim/core/defs.ts';
import { hypot } from '../../../sim/core/math.ts';
import type { Unit } from '../../../sim/core/unit.ts';
import type { World } from '../../../sim/core/world.ts';
import { giveShield } from '../../../sim/systems/damage.ts';
import { push } from '../../../sim/systems/motion.ts';
import { launchLine } from '../../../sim/systems/projectiles.ts';
import { applyStatus } from '../../../sim/systems/status.ts';
import { createZone } from '../../../sim/systems/zones.ts';
import { barrowsOf } from './barrows.ts';

/** Q: drags a claw through the ground toward himself, and everybody on the way with it. */
export const graveRake: AbilityDef = {
  id: 'dunmarrow.rake',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [8, 7.4, 6.8, 6.2],
  mana: [35, 38, 41, 44],
  windup: 0.3,
  values: {
    range: [5.8],
    width: [2.4],
    damage: [65, 105, 145, 185],
    healthShare: [0.04],
    monsters: [1.35],
    pull: [2],
    pullTime: [0.28],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    const amount = value('damage') + value('healthShare') * caster.stats.health;
    const [length, width] = [value('range'), value('width')];
    burst(world, caster, 'dunmarrow.rake', length, { x: caster.x, y: caster.y, dirX, dirY });
    for (const target of enemiesOnLine(world, caster, caster.x, caster.y, dirX, dirY, length, width)) {
      const gap = hypot(caster.x - target.x, caster.y - target.y) || 1;
      const [x, y] = [(caster.x - target.x) / gap, (caster.y - target.y) / gap];
      const factor = target.def.kind === 'monster' ? value('monsters') : 1;
      abilityDamage(world, caster, target, {
        amount: amount * factor,
        type: 'physical',
        visual: 'dunmarrow.rake',
        area: true,
        dirX: x,
        dirY: y,
      });
      const way = Math.min(value('pull'), gap - caster.def.radius - target.def.radius);
      if (way > 0) push(world, target, x, y, way, value('pullTime'), 0.15);
    }
  },
};

/** One column of bones. Whoever has met another one of the same call feels the next one less. */
function march(
  world: World,
  unit: Unit,
  from: { x: number; y: number },
  x: number,
  y: number,
  value: (name: string) => number,
  met: Set<number>,
): void {
  const way = hypot(x - from.x, y - from.y);
  if (way < 0.5) return;
  const dirX = (x - from.x) / way;
  const dirY = (y - from.y) / way;
  const amount = value('damage') + value('attackShare') * unit.stats.attack;
  const shot = launchLine(world, unit, {
    dirX,
    dirY,
    speed: value('speed'),
    // They do not stop right on the spot, otherwise a step aside at the last moment would always be enough.
    range: way + value('radius'),
    radius: value('width') / 2,
    visual: 'dunmarrow.column',
    onPierce(_, __, target) {
      const share = met.has(target.id) ? value('later') : 1;
      met.add(target.id);
      const hit = { type: 'physical', visual: 'dunmarrow.column', dirX, dirY } as const;
      abilityDamage(world, unit, target, { ...hit, amount: amount * share });
      applyStatus(world, target, 'slow', value('slowTime'), unit, value('slow'));
      return true;
    },
  });
  shot.x = from.x;
  shot.y = from.y;
}

/** W: the dead march to a place, one column from his feet and one from every barrow close enough. */
export const musterTheDead: AbilityDef = {
  id: 'dunmarrow.muster',
  targeting: { shape: 'circle', range: 'range', radius: 'radius' },
  maxRank: 4,
  cooldown: [13, 12, 11, 10],
  mana: [50, 55, 60, 65],
  windup: 0.25,
  values: {
    range: [10],
    radius: [1.6],
    reach: [28],
    most: [3],
    speed: [13],
    width: [1.9],
    damage: [45, 75, 105, 135],
    attackShare: [0.45],
    later: [0.5],
    slow: [0.3, 0.34, 0.38, 0.42],
    slowTime: [1.25],
  },
  onRelease({ world, caster, x, y, value }) {
    const met = new Set<number>();
    march(world, caster, caster, x, y, value, met);
    const graves = barrowsOf(world, caster)
      .map((barrow) => ({ barrow, gap: hypot(barrow.x - x, barrow.y - y) }))
      .filter(({ gap }) => gap <= value('reach'))
      .sort((a, b) => a.gap - b.gap)
      .slice(0, value('most'));
    for (const { barrow } of graves) {
      burst(world, caster, 'dunmarrow.open', 1.4, barrow);
      march(world, caster, barrow, x, y, value, met);
    }
  },
};

/** E: puts on what the dead were given. Every barrow adds to it. */
export const graveGoods: AbilityDef = {
  id: 'dunmarrow.grave_goods',
  targeting: { shape: 'self' },
  maxRank: 4,
  cooldown: [13, 12, 11, 10],
  mana: [45],
  windup: 0,
  values: {
    shield: [45, 70, 95, 120],
    healthShare: [0.04],
    perBarrow: [12, 18, 24, 30],
    duration: [3],
    speed: [0.22, 0.26, 0.3, 0.34],
    speedTime: [2],
  },
  onRelease({ world, caster, value }) {
    const count = barrowsOf(world, caster).length;
    const amount = value('shield') + value('healthShare') * caster.stats.health + value('perBarrow') * count;
    giveShield(world, caster, amount, value('duration'), caster);
    boost(world, caster, 'grave_goods', { percent: { moveSpeed: value('speed') } }, value('speedTime'));
    burst(world, caster, 'dunmarrow.goods', 1.6);
  },
};

/** R: a ring of tombs. Nobody walks through it, and whoever touches it is thrown back to their side. */
export const stateFuneral: AbilityDef = {
  id: 'dunmarrow.funeral',
  targeting: { shape: 'circle', range: 'range', radius: 'radius' },
  maxRank: 3,
  cooldown: [115, 100, 85],
  mana: [100],
  windup: 0.5,
  interrupted: 0.3,
  values: {
    range: [7],
    radius: [5.4],
    duration: [3, 3.5, 4],
    damage: [90, 150, 210],
    healthShare: [0.05],
    again: [0.4],
    pause: [0.8],
    thickness: [0.7],
    bump: [2.4],
    bumpTime: [0.35],
    slow: [0.4],
    slowTime: [1],
  },
  onRelease({ world, caster, x, y, value }) {
    const radius = value('radius');
    const amount = value('damage') + value('healthShare') * caster.stats.health;
    /** On which side of the ring everybody stands: 1 inside, -1 outside. */
    const sides = new Map<number, number>();
    const struck = new Map<number, number>();
    burst(world, caster, 'dunmarrow.funeral', radius, { x, y });
    const bump = (target: Unit, gap: number) => {
      const side = sides.get(target.id)!;
      const outX = gap > 1e-3 ? (target.x - x) / gap : 1;
      const outY = gap > 1e-3 ? (target.y - y) / gap : 0;
      const last = struck.get(target.id);
      if (last === undefined || world.time - last > value('pause')) {
        struck.set(target.id, world.time);
        abilityDamage(world, caster, target, {
          amount: amount * (last === undefined ? 1 : value('again')),
          type: 'magic',
          visual: 'dunmarrow.tomb',
          area: true,
          dirX: -outX * side,
          dirY: -outY * side,
        });
        applyStatus(world, target, 'slow', value('slowTime'), caster, value('slow'));
      }
      push(world, target, -outX * side, -outY * side, value('bump'), value('bumpTime'), 0.4);
    };
    createZone(world, caster, {
      visual: 'dunmarrow.ring',
      x,
      y,
      radius,
      duration: value('duration'),
      fence: true,
      tick(w) {
        for (const target of enemiesInCircle(w, caster, x, y, radius + 2)) {
          if (target.motion?.forced) continue;
          const gap = hypot(target.x - x, target.y - y);
          const touches = Math.abs(gap - radius) <= value('thickness') + target.def.radius * 0.6;
          // Whoever stands right where the tombs rise is caught. Later only a leap or a blink leads past them.
          if (!sides.has(target.id)) sides.set(target.id, touches || gap < radius ? 1 : -1);
          else if (!touches || target.lift > 0.4) sides.set(target.id, gap < radius ? 1 : -1);
          if (touches && target.lift <= 0.4) bump(target, gap);
        }
      },
    });
  },
};
