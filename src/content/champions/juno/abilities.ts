import { abilityDamage, closestInCone } from '../../../sim/abilities/blocks.ts';
import type { AbilityDef } from '../../../sim/core/defs.ts';
import { startDash } from '../../../sim/systems/motion.ts';
import { launchHoming, launchLine } from '../../../sim/systems/projectiles.ts';
import { applyStatus } from '../../../sim/systems/status.ts';
import { createZone } from '../../../sim/systems/zones.ts';

/** Q: a shot that jumps to an enemy behind the first one, harder when the first one dies. */
export const ricochet: AbilityDef = {
  id: 'juno.ricochet',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [7, 6.5, 6, 5.5],
  mana: [40, 45, 50, 55],
  windup: 0.2,
  values: {
    range: [11],
    width: [1],
    speed: [46],
    damage: [55, 90, 125, 160],
    attackShare: [0.8],
    jumpRange: [6.5],
    jumpSpread: [1.9],
    jumpShare: [0.7],
    jumpShareOnKill: [1.4],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    const amount = value('damage') + value('attackShare') * caster.stats.attack;
    const jumpRange = value('jumpRange');
    const jumpSpread = value('jumpSpread');
    const jumpShare = value('jumpShare');
    const jumpShareOnKill = value('jumpShareOnKill');
    launchLine(world, caster, {
      dirX,
      dirY,
      speed: value('speed'),
      range: value('range'),
      radius: value('width') / 2,
      visual: 'juno.ricochet',
      onPierce(_, shot, first) {
        const hit = { type: 'physical', visual: 'juno.ricochet' } as const;
        abilityDamage(world, caster, first, { ...hit, amount, dirX: shot.dirX, dirY: shot.dirY });
        const share = first.alive ? jumpShare : jumpShareOnKill;
        const { x, y } = first;
        const second = closestInCone(world, caster, x, y, dirX, dirY, jumpRange, jumpSpread, first);
        if (second) {
          const jump = launchHoming(
            world,
            caster,
            second,
            value('speed'),
            'juno.ricochet',
            (__, s, target) => {
              abilityDamage(world, caster, target, {
                ...hit,
                amount: amount * share,
                dirX: s.dirX,
                dirY: s.dirY,
              });
            },
          );
          jump.x = x;
          jump.y = y;
        }
        return false;
      },
    });
  },
};

/** W: smoke that nobody can look into from outside. */
export const censer: AbilityDef = {
  id: 'juno.censer',
  targeting: { shape: 'circle', range: 'range', radius: 'radius' },
  maxRank: 4,
  cooldown: [20, 18, 16, 14],
  mana: [70],
  windup: 0.2,
  values: { range: [8], radius: [3.6], duration: [4, 4.5, 5, 5.5] },
  onRelease({ world, caster, x, y, value }) {
    createZone(world, caster, {
      visual: 'juno.censer',
      x,
      y,
      radius: value('radius'),
      duration: value('duration'),
      hides: true,
    });
  },
};

/** E: fires a short blast forward and is thrown backward. The next attack is ready at once. */
export const recoil: AbilityDef = {
  id: 'juno.recoil',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [15, 13.5, 12, 10.5],
  mana: [50],
  windup: 0,
  mobility: true,
  values: {
    range: [5.5],
    width: [1.8],
    speed: [48],
    damage: [40, 70, 100, 130],
    attackShare: [0.5],
    slow: [0.35],
    slowTime: [1.25],
    back: [5.2],
    airtime: [0.3],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    const amount = value('damage') + value('attackShare') * caster.stats.attack;
    const slow = value('slow');
    const slowTime = value('slowTime');
    launchLine(world, caster, {
      dirX,
      dirY,
      speed: value('speed'),
      range: value('range'),
      radius: value('width') / 2,
      visual: 'juno.recoil',
      onPierce(_, __, target) {
        abilityDamage(world, caster, target, { amount, type: 'physical', visual: 'juno.recoil', dirX, dirY });
        applyStatus(world, target, 'slow', slowTime, caster, slow);
        return true;
      },
    });
    const back = value('back');
    startDash(world, caster, caster.x - dirX * back, caster.y - dirY * back, value('airtime'), 1.1);
    caster.attackReadyAt = world.time;
  },
};

/** R: takes aim, then one shot across the lane that grows with every unit it passes through. */
export const canonize: AbilityDef = {
  id: 'juno.canonize',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 3,
  cooldown: [100, 85, 70],
  mana: [100],
  windup: 1,
  interrupted: 0.3,
  values: {
    range: [46],
    width: [1.9],
    speed: [120],
    damage: [200, 325, 450],
    attackShare: [1.1],
    growth: [0.12],
    growthCap: [0.6],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    const amount = value('damage') + value('attackShare') * caster.stats.attack;
    const growth = value('growth');
    const cap = value('growthCap');
    launchLine(world, caster, {
      dirX,
      dirY,
      speed: value('speed'),
      range: value('range'),
      radius: value('width') / 2,
      visual: 'juno.canonize',
      onPierce(_, shot, target) {
        const bonus = Math.min(cap, growth * (shot.hits.length - 1));
        abilityDamage(world, caster, target, {
          amount: amount * (1 + bonus),
          type: 'physical',
          visual: 'juno.canonize',
          dirX,
          dirY,
        });
        return true;
      },
    });
  },
};
