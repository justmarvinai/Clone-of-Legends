import { abilityDamage, alliesInCircle, burst, enemiesInCircle } from '../../../sim/abilities/blocks.ts';
import type { AbilityDef } from '../../../sim/core/defs.ts';
import { hypot } from '../../../sim/core/math.ts';
import type { Unit } from '../../../sim/core/unit.ts';
import { giveShield } from '../../../sim/systems/damage.ts';
import { push, swing } from '../../../sim/systems/motion.ts';
import { launchLine } from '../../../sim/systems/projectiles.ts';
import { applyStatus } from '../../../sim/systems/status.ts';
import { comeHome, sendAway, sheepOf, surround } from './flock.ts';

/** Q: all sheep that stand around him charge and throw everybody on the way into the air. */
export const sendThem: AbilityDef = {
  id: 'bastian.send_them',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [13, 12, 11, 10],
  mana: [50, 55, 60, 65],
  windup: 0.28,
  whyNot: (_world, unit) => (sheepOf(unit) > 0 ? null : 'empty'),
  values: {
    range: [8.6],
    width: [1.9],
    speed: [17],
    damage: [40, 65, 90, 115],
    healthShare: [0.02],
    perSheep: [0.2],
    up: [0.55],
    upPerSheep: [0.12],
    away: [3],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    const count = sendAway(caster);
    if (count === 0) return;
    const amount =
      (value('damage') + value('healthShare') * caster.stats.health) * (1 + value('perSheep') * count);
    const seconds = value('up') + value('upPerSheep') * count;
    launchLine(world, caster, {
      dirX,
      dirY,
      speed: value('speed'),
      range: value('range'),
      radius: value('width') / 2,
      visual: `bastian.sheep_${count}`,
      onPierce(_, __, target) {
        const hit = { type: 'magic', visual: 'bastian.sheep', area: true, dirX, dirY } as const;
        abilityDamage(world, caster, target, { ...hit, amount });
        push(world, target, dirX, dirY, 0.6, seconds, 1.3);
        return true;
      },
    });
    world.later(value('away'), () => comeHome(caster, count));
  },
};

/** W: the sheep stand around a friend, who gets a shield. Each of them catches one shot. */
export const gatherRound: AbilityDef = {
  id: 'bastian.gather_round',
  targeting: { shape: 'unit', range: 'range', side: 'friend' },
  maxRank: 4,
  cooldown: [14, 13, 12, 11],
  mana: [55, 60, 65, 70],
  windup: 0,
  values: {
    range: [8],
    shield: [50, 80, 110, 140],
    healthShare: [0.025],
    perSheep: [12, 18, 24, 30],
    duration: [3],
  },
  onRelease({ world, caster, target, value }) {
    if (!target?.alive) return;
    const seconds = value('duration');
    const count = target === caster ? sheepOf(caster) : surround(world, caster, target, seconds);
    const amount = value('shield') + value('healthShare') * caster.stats.health + value('perSheep') * count;
    giveShield(world, target, amount, seconds, caster);
    burst(world, caster, 'bastian.gather', 1.6, target);
  },
};

/** E: hooks somebody next to him and swings them around to where he points. Enemies first, then friends. */
export const crook: AbilityDef = {
  id: 'bastian.crook',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [15, 14, 13, 12],
  mana: [50],
  windup: 0.22,
  values: {
    range: [4],
    width: [1.6],
    reach: [2.9],
    damage: [55, 90, 125, 160],
    healthShare: [0.03],
    swing: [0.42],
    slow: [0.4],
    slowTime: [1.25],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    const { x, y } = caster;
    const closest = (units: Unit[]) =>
      units
        .filter(({ def }) => !def.anchored)
        .sort((a, b) => rank(a) - rank(b) || hypot(a.x - x, a.y - y) - hypot(b.x - x, b.y - y))[0];
    const reach = value('reach') + caster.def.radius;
    const friends = alliesInCircle(world, caster, x, y, reach).filter(
      (unit) => unit !== caster && unit.def.kind === 'champion',
    );
    const caught = closest(enemiesInCircle(world, caster, x, y, reach)) ?? closest(friends);
    burst(world, caster, 'bastian.crook', reach, { x, y, dirX, dirY });
    if (!caught) return;
    if (caught.team !== caster.team) {
      const amount = value('damage') + value('healthShare') * caster.stats.health;
      abilityDamage(world, caster, caught, { amount, type: 'magic', visual: 'bastian.crook', dirX, dirY });
      if (!caught.alive) return;
    }
    const [toX, toY] = [x + dirX * value('range'), y + dirY * value('range')];
    swing(world, caught, x, y, toX, toY, value('swing'), 0.9, (_, unit) => {
      if (unit.team !== caster.team)
        applyStatus(world, unit, 'slow', value('slowTime'), caster, value('slow'));
    });
  },
};

const rank = ({ def }: Unit) => (def.kind === 'champion' ? 0 : 1);

/** R: a whole herd of stone thunders across the land and carries enemies along. */
export const stampede: AbilityDef = {
  id: 'bastian.stampede',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 3,
  cooldown: [120, 105, 90],
  mana: [100],
  windup: 0.65,
  interrupted: 0.3,
  values: {
    range: [23],
    width: [6.4],
    speed: [15],
    damage: [140, 225, 310],
    healthShare: [0.04],
    carry: [0.7],
    slow: [0.4],
    slowTime: [1.5],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    const amount = value('damage') + value('healthShare') * caster.stats.health;
    const carry = value('carry');
    launchLine(world, caster, {
      dirX,
      dirY,
      speed: value('speed'),
      range: value('range'),
      radius: value('width') / 2,
      visual: 'bastian.herd',
      onPierce(_, shot, target) {
        const hit = { type: 'magic', visual: 'bastian.herd', area: true, dirX, dirY } as const;
        abilityDamage(world, caster, target, { ...hit, amount });
        const way = Math.min(shot.remaining, shot.speed * carry * 0.85);
        push(world, target, dirX, dirY, way, carry, 0.5);
        if (target.motion) target.motion.steady = true;
        applyStatus(world, target, 'slow', carry + value('slowTime'), caster, value('slow'));
        return true;
      },
    });
  },
};
