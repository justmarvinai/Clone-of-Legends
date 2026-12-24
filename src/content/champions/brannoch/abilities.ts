import { abilityDamage, burst, enemiesInCircle, enemiesInCone } from '../../../sim/abilities/blocks.ts';
import { type AbilityDef, atRank } from '../../../sim/core/defs.ts';
import { segmentDistance } from '../../../sim/core/math.ts';
import { abilityIn, canStrike, setMod, type Unit } from '../../../sim/core/unit.ts';
import type { World } from '../../../sim/core/world.ts';
import { createBarrier } from '../../../sim/systems/barriers.ts';
import { push, startCharge } from '../../../sim/systems/motion.ts';
import { applyStatus } from '../../../sim/systems/status.ts';
import { countToll, endBrace, STANCE } from './toll.ts';

/** Q: a gate that lets friends through and nobody else. */
export const barredWay: AbilityDef = {
  id: 'brannoch.gate',
  targeting: { shape: 'gate', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [13, 12, 11, 10],
  mana: [45, 50, 55, 60],
  windup: 0.25,
  values: {
    range: [5],
    width: [5.6],
    duration: [2, 2.25, 2.5, 2.75],
    damage: [60, 95, 130, 165],
    healthShare: [0.03],
    reach: [1.3],
  },
  onRelease({ world, caster, x, y, dirX, dirY, value }) {
    const half = value('width') / 2;
    const reach = value('reach');
    const hit = world.units.filter(
      (unit) =>
        canStrike(caster, unit) &&
        segmentDistance(unit.x, unit.y, x + dirY * half, y - dirX * half, x - dirY * half, y + dirX * half) <=
          reach + unit.def.radius,
    );
    const amount = value('damage') + value('healthShare') * caster.stats.health;
    for (const target of hit) {
      abilityDamage(world, caster, target, {
        amount,
        type: 'physical',
        visual: 'brannoch.gate',
        dirX,
        dirY,
      });
    }
    createBarrier(world, caster, {
      visual: 'brannoch.gate',
      x,
      y,
      dirX,
      dirY,
      width: value('width'),
      duration: value('duration'),
    });
    if (hit.length > 0) countToll(world, caster);
  },
};

function shockwave(world: World, unit: Unit): boolean {
  if (unit.stance !== STANCE.brace) return false;
  const ability = abilityIn(unit, 'W')!;
  const value = (name: string) => atRank(ability.def.values[name], ability.rank);
  const dirX = Math.cos(unit.facing);
  const dirY = Math.sin(unit.facing);
  const amount = value('damage') + unit.memory.stored;
  endBrace(unit);
  burst(world, unit, 'brannoch.release', value('range'));
  const hit = enemiesInCone(world, unit, dirX, dirY, value('range'), value('spread'));
  for (const target of hit) {
    const visual = 'brannoch.release';
    abilityDamage(world, unit, target, { amount, type: 'magic', visual, area: true, dirX, dirY });
    push(world, target, dirX, dirY, value('push'), 0.25, 0.3);
  }
  if (hit.length > 0) countToll(world, unit);
  return true;
}

/** W: hides behind the door. Pressing again throws the stored blows back. */
export const standFirm: AbilityDef = {
  id: 'brannoch.brace',
  targeting: { shape: 'cone', range: 'range', spread: 'spread' },
  maxRank: 4,
  cooldown: [16, 15, 14, 13],
  mana: [50],
  windup: 0,
  values: {
    duration: [2.5],
    share: [0.4, 0.45, 0.5, 0.55],
    slow: [0.35],
    cap: [160, 240, 320, 400],
    range: [5],
    spread: [1.7],
    damage: [50, 80, 110, 140],
    push: [1.2],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    caster.stance = STANCE.brace;
    caster.facing = Math.atan2(dirY, dirX);
    caster.facingLocked = true;
    caster.memory.braceUntil = world.time + value('duration');
    caster.memory.braceShare = value('share');
    caster.memory.braceCap = value('cap');
    caster.memory.stored = 0;
    setMod(caster, 'brace', { percent: { moveSpeed: -value('slow') } });
    // Tenacity must not shorten what he does to himself.
    caster.statuses.push({
      kind: 'disarm',
      source: caster.id,
      until: caster.memory.braceUntil,
      strength: 1,
    });
  },
  recast: shockwave,
};

/** E: runs people over sideways. Whoever hits a wall or a gate is stunned. */
export const shoulderThrough: AbilityDef = {
  id: 'brannoch.charge',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [15, 14, 13, 12],
  mana: [60],
  windup: 0.12,
  mobility: true,
  values: {
    range: [7.5],
    width: [2.6],
    speed: [16],
    damage: [55, 88, 121, 154],
    attackShare: [0.55],
    shove: [3.4],
    shoveTime: [0.32],
    stun: [1, 1.1, 1.2, 1.3],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    if (caster.stance === STANCE.brace) endBrace(caster);
    const touched: number[] = [];
    const amount = value('damage') + value('attackShare') * caster.stats.attack;
    const stun = value('stun');
    const contact = (w: World, unit: Unit) => {
      for (const target of enemiesInCircle(w, unit, unit.x, unit.y, value('width') / 2)) {
        if (touched.includes(target.id)) continue;
        touched.push(target.id);
        if (touched.length === 1) countToll(w, unit);
        const dx = target.x - unit.x;
        const dy = target.y - unit.y;
        // Off to the side on which they stand, a little forward.
        const side = dirX * dy - dirY * dx >= 0 ? 1 : -1;
        const awayX = -dirY * side * 0.9 + dirX * 0.44;
        const awayY = dirX * side * 0.9 + dirY * 0.44;
        const visual = 'brannoch.charge';
        abilityDamage(w, unit, target, { amount, type: 'physical', visual, dirX: awayX, dirY: awayY });
        const crashed = push(
          w,
          target,
          awayX,
          awayY,
          value('shove'),
          value('shoveTime'),
          0.5,
          (_, victim) => {
            if (!crashed) return;
            applyStatus(w, victim, 'stun', stun, unit);
            burst(w, victim, 'brannoch.crash', 1.4, { x: victim.x, y: victim.y, dirX: awayX, dirY: awayY });
          },
        );
      }
    };
    startCharge(world, caster, dirX, dirY, value('range'), value('speed'), contact, (_, unit) => {
      if (unit.stance === STANCE.charge) unit.stance = STANCE.none;
    });
    caster.stance = STANCE.charge;
  },
};

/** R: two tall gates slide together and carry everyone between them to the middle. */
export const closingTime: AbilityDef = {
  id: 'brannoch.vice',
  targeting: { shape: 'vice', range: 'range', width: 'width', reach: 'reach' },
  maxRank: 3,
  cooldown: [110, 95, 80],
  mana: [100],
  windup: 0.6,
  interrupted: 0.3,
  values: {
    range: [9],
    width: [8],
    reach: [7.5],
    gap: [1.5],
    slideTime: [0.85],
    stay: [1.4],
    damage: [140, 230, 320],
    healthShare: [0.05],
    stun: [0.75, 1, 1.25],
  },
  onRelease({ world, caster, x, y, dirX, dirY, value }) {
    const reach = value('reach');
    const gap = value('gap');
    const slideTime = value('slideTime');
    const width = value('width');
    for (const side of [1, -1]) {
      createBarrier(world, caster, {
        visual: 'brannoch.vice',
        x: x + dirX * reach * side,
        y: y + dirY * reach * side,
        dirX: -dirX * side,
        dirY: -dirY * side,
        width,
        duration: slideTime + value('stay'),
        slide: (reach - gap) / slideTime,
        slideTime,
      });
    }
    const amount = value('damage') + value('healthShare') * caster.stats.health;
    const stun = value('stun');
    world.later(slideTime, () => {
      burst(world, caster, 'brannoch.vice', width / 2, { x, y, dirX, dirY });
      const hit = enemiesInCircle(world, caster, x, y, width / 2 + gap).filter((unit) => {
        const across = Math.abs((unit.x - x) * dirX + (unit.y - y) * dirY);
        const along = Math.abs(-(unit.x - x) * dirY + (unit.y - y) * dirX);
        return across <= gap + unit.def.radius && along <= width / 2 + unit.def.radius;
      });
      for (const target of hit) {
        const side = (target.x - x) * dirX + (target.y - y) * dirY > 0 ? -1 : 1;
        abilityDamage(world, caster, target, {
          amount,
          type: 'magic',
          visual: 'brannoch.vice',
          area: true,
          dirX: dirX * side,
          dirY: dirY * side,
        });
        applyStatus(world, target, 'stun', stun, caster);
      }
      if (hit.length > 0) countToll(world, caster);
    });
  },
};
