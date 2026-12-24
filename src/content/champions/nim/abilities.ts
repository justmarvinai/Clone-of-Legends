import { abilityDamage, boost, burst, enemiesInCircle } from '../../../sim/abilities/blocks.ts';
import { DT } from '../../../sim/core/constants.ts';
import type { AbilityDef } from '../../../sim/core/defs.ts';
import { addEffect, type EffectDef } from '../../../sim/core/effects.ts';
import { hypot } from '../../../sim/core/math.ts';
import type { Unit } from '../../../sim/core/unit.ts';
import type { World } from '../../../sim/core/world.ts';
import { push, startDash } from '../../../sim/systems/motion.ts';
import { launchHoming, launchLine, type Projectile } from '../../../sim/systems/projectiles.ts';
import { applyStatus } from '../../../sim/systems/status.ts';
import { createZone } from '../../../sim/systems/zones.ts';
import { DOUBLE, FACE, faceOf, named } from './coin.ts';
import { leaveDecoy } from './decoy.ts';

/** Q: heads bounces to a second enemy, tails flies through everybody and comes back. */
export const toss: AbilityDef = {
  id: 'nim.toss',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [7, 6.4, 5.8, 5.2],
  mana: [45, 50, 55, 60],
  windup: 0.2,
  values: {
    range: [9.4],
    width: [1.3],
    speed: [23],
    damage: [60, 98, 136, 174],
    power: [0.55],
    bounce: [6],
    bounceShare: [0.85],
    returnShare: [0.7],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    const face = faceOf(caster);
    const visual = named('nim.toss', face);
    const amount = value('damage') + value('power') * caster.stats.power;
    const speed = value('speed');
    const radius = value('width') / 2;
    let bounced = false;
    const struck = (target: Unit, shot: Projectile, share: number) =>
      abilityDamage(world, caster, target, {
        amount: amount * share,
        type: 'magic',
        visual,
        dirX: shot.dirX,
        dirY: shot.dirY,
      });
    const bounce = (first: Unit) => {
      bounced = true;
      const next = nextFor(world, caster, first, value('bounce'));
      if (!next) return;
      const shot = launchHoming(world, caster, next, speed * 1.15, visual, (_, coin, target) =>
        struck(target, coin, value('bounceShare')),
      );
      shot.x = first.x;
      shot.y = first.y;
    };
    launchLine(world, caster, {
      dirX,
      dirY,
      speed,
      radius,
      visual,
      range: value('range'),
      onPierce(_, shot, target) {
        struck(target, shot, 1);
        if (face !== FACE.tails && !bounced) bounce(target);
        return face !== FACE.heads;
      },
      onEnd(_, shot) {
        if (face !== FACE.heads)
          comeBack(world, caster, shot, visual, speed, radius, (target, coin) =>
            struck(target, coin, value('returnShare')),
          );
      },
    });
  },
};

/** The closest other enemy in view, champions first. */
function nextFor(world: World, unit: Unit, first: Unit, reach: number): Unit | null {
  let best: Unit | null = null;
  let bestScore = Infinity;
  for (const other of enemiesInCircle(world, unit, first.x, first.y, reach)) {
    if (other === first || (unit.team !== 2 && !other.seen[unit.team])) continue;
    const score = hypot(other.x - first.x, other.y - first.y) - (other.def.kind === 'champion' ? 100 : 0);
    if (score >= bestScore) continue;
    best = other;
    bestScore = score;
  }
  return best;
}

/** The coin rolls back to his hand, wherever he has gone meanwhile. */
function comeBack(
  world: World,
  unit: Unit,
  { x, y }: Projectile,
  visual: string,
  speed: number,
  radius: number,
  onHit: (target: Unit, shot: Projectile) => void,
): void {
  const way = hypot(unit.x - x, unit.y - y);
  if (!unit.alive || way < 0.5) return;
  const shot = launchLine(world, unit, {
    dirX: (unit.x - x) / way,
    dirY: (unit.y - y) / way,
    speed: speed * 1.1,
    range: way,
    radius,
    visual,
    onPierce(_, coin, target) {
      onHit(target, coin);
      return true;
    },
  });
  shot.x = x;
  shot.y = y;
}

/** W: throws the coin up. Where it lands, heads stuns and tails pulls everybody in. */
export const callIt: AbilityDef = {
  id: 'nim.call_it',
  targeting: { shape: 'circle', range: 'range', radius: 'radius' },
  maxRank: 4,
  cooldown: [14, 13, 12, 11],
  mana: [60, 65, 70, 75],
  windup: 0.2,
  values: {
    range: [8.8],
    radius: [2.6],
    delay: [0.9],
    damage: [65, 105, 145, 185],
    power: [0.55],
    stun: [1, 1.15, 1.3, 1.45],
    pullTime: [0.35],
    slow: [0.4],
    slowTime: [1.5],
  },
  onRelease({ world, caster, x, y, value }) {
    const face = faceOf(caster);
    const amount = value('damage') + value('power') * caster.stats.power;
    const radius = value('radius');
    createZone(world, caster, { visual: named('nim.call', face), x, y, radius, duration: value('delay') });
    world.later(value('delay'), () => {
      burst(world, caster, named('nim.landed', face), radius, { x, y });
      for (const target of enemiesInCircle(world, caster, x, y, radius)) {
        abilityDamage(world, caster, target, { amount, type: 'magic', visual: 'nim.landed', area: true });
        if (face !== FACE.heads) {
          const gap = hypot(x - target.x, y - target.y);
          const way = Math.max(0, gap - 0.4);
          if (way > 0)
            push(world, target, (x - target.x) / gap, (y - target.y) / gap, way, value('pullTime'), 0.3);
          applyStatus(world, target, 'slow', value('slowTime'), caster, value('slow'));
        }
        if (face !== FACE.tails) applyStatus(world, target, 'stun', value('stun'), caster);
      }
    });
  },
};

/** E: a step aside. Heads leaves a double behind, tails nobody at all. */
export const sleight: AbilityDef = {
  id: 'nim.sleight',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [17, 15.5, 14, 12.5],
  mana: [50],
  windup: 0,
  mobility: true,
  values: {
    range: [4.4],
    width: [1.2],
    speed: [17],
    lasts: [3.2],
    radius: [2.6],
    damage: [45, 75, 105, 135],
    power: [0.35],
    stealth: [1.1, 1.3, 1.5, 1.7],
    faster: [0.2],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    const face = faceOf(caster);
    burst(world, caster, named('nim.sleight', face), 1.4);
    if (face !== FACE.tails) {
      const damage = value('damage') + value('power') * caster.stats.power;
      leaveDecoy(world, caster, { lasts: value('lasts'), radius: value('radius'), damage });
    }
    const [x, y] = [caster.x + dirX * value('range'), caster.y + dirY * value('range')];
    startDash(world, caster, x, y, value('range') / value('speed'), 0.25);
    if (face !== FACE.heads) {
      caster.stealthUntil = world.time + value('stealth');
      boost(world, caster, 'sleight', { percent: { moveSpeed: value('faster') } }, value('stealth'));
    }
  },
};

/** Every ability plays both sides at once. He pays for it with his own skin. */
const double: EffectDef = {
  id: DOUBLE,
  badge: 'good',
  values: {},
  beforeDamageTaken(_world, _unit, info, { state }) {
    info.amount *= 1 + state.risk;
  },
  onTick(_world, unit, { state }) {
    for (const ability of unit.abilities) {
      if (ability.slot === 'Q' || ability.slot === 'W' || ability.slot === 'E')
        ability.readyAt -= DT * state.faster;
    }
  },
};

/** R: for some seconds the coin shows both faces. */
export const doubleOrNothing: AbilityDef = {
  id: 'nim.double_or_nothing',
  targeting: { shape: 'self' },
  maxRank: 3,
  cooldown: [105, 90, 75],
  mana: [100],
  windup: 0.25,
  interrupted: 0.3,
  values: { duration: [5, 5.5, 6], risk: [0.15], faster: [0.5, 0.75, 1] },
  onRelease({ world, caster, value }) {
    const { state } = addEffect(world, caster, double, { duration: value('duration') });
    state.risk = value('risk');
    state.faster = value('faster');
    for (const ability of caster.abilities) {
      if (ability.slot === 'Q' || ability.slot === 'W' || ability.slot === 'E') ability.readyAt = world.time;
    }
    burst(world, caster, 'nim.double', 2.4);
  },
};
