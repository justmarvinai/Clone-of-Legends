import { abilityDamage, burst, enemiesInCircle, enemiesOnLine } from '../../../sim/abilities/blocks.ts';
import type { AbilityDef } from '../../../sim/core/defs.ts';
import { atRank } from '../../../sim/core/defs.ts';
import { hypot } from '../../../sim/core/math.ts';
import { abilityIn, type Unit } from '../../../sim/core/unit.ts';
import type { World } from '../../../sim/core/world.ts';
import { startCharge } from '../../../sim/systems/motion.ts';
import { launchLine } from '../../../sim/systems/projectiles.ts';
import { applyStatus } from '../../../sim/systems/status.ts';
import { createZone } from '../../../sim/systems/zones.ts';
import { annotate, sentenceOf, type Word } from './annotated.ts';

type Values = (name: string) => number;

/** Numbers of a basic ability at the rank she has right now, for the ultimate. */
const valuesOf =
  (unit: Unit, def: AbilityDef, slot: 'Q' | 'W' | 'E'): Values =>
  (name) =>
    atRank(def.values[name], abilityIn(unit, slot)?.rank ?? 1);

const amountOf = (unit: Unit, value: Values) => value('damage') + value('power') * unit.stats.power;

function writeStroke(world: World, unit: Unit, dirX: number, dirY: number, value: Values, share = 1): void {
  const amount = amountOf(unit, value) * share;
  const later = value('later');
  launchLine(world, unit, {
    dirX,
    dirY,
    speed: value('speed'),
    range: value('range'),
    radius: value('width') / 2,
    visual: 'vespera.stroke',
    onPierce(_, shot, target) {
      const part = shot.hits.length > 1 ? later : 1;
      const hit = { type: 'magic', visual: 'vespera.stroke', dirX, dirY } as const;
      abilityDamage(world, unit, target, { ...hit, amount: amount * part });
      annotate(world, unit, target);
      return true;
    },
  });
}

function writeStop(world: World, unit: Unit, x: number, y: number, value: Values, share = 1): void {
  const amount = amountOf(unit, value) * share;
  const radius = value('radius');
  const core = value('core');
  const [stun, slow, slowTime] = ['stun', 'slow', 'slowTime'].map(value);
  createZone(world, unit, { visual: 'vespera.stop', x, y, radius, duration: value('delay') });
  world.later(value('delay'), () => {
    burst(world, unit, 'vespera.stop', radius, { x, y });
    for (const target of enemiesInCircle(world, unit, x, y, radius)) {
      const gap = hypot(target.x - x, target.y - y);
      abilityDamage(world, unit, target, { amount, type: 'magic', visual: 'vespera.stop', area: true });
      if (gap <= core + target.def.radius) applyStatus(world, target, 'stun', stun, unit);
      else applyStatus(world, target, 'slow', slowTime, unit, slow);
      annotate(world, unit, target);
    }
  });
}

function crossOut(
  world: World,
  unit: Unit,
  dirX: number,
  dirY: number,
  length: number,
  value: Values,
  share = 1,
): void {
  const amount = amountOf(unit, value) * share;
  const width = value('width');
  for (const target of enemiesOnLine(world, unit, unit.x, unit.y, dirX, dirY, length, width)) {
    const hit = { type: 'magic', visual: 'vespera.strike', area: true, dirX, dirY } as const;
    abilityDamage(world, unit, target, { ...hit, amount });
    annotate(world, unit, target);
  }
}

/** Q: a fast line of ink that runs through everybody. */
export const stroke: AbilityDef = {
  id: 'vespera.stroke',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [6.5, 6, 5.5, 5],
  mana: [45, 50, 55, 60],
  windup: 0.2,
  values: {
    range: [10.5],
    width: [1.1],
    speed: [30],
    damage: [60, 100, 140, 180],
    power: [0.6],
    later: [0.7],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    writeStroke(world, caster, dirX, dirY, value);
  },
};

/** W: a dot that lands after a moment. Its middle stuns. */
export const fullStop: AbilityDef = {
  id: 'vespera.full_stop',
  targeting: { shape: 'circle', range: 'range', radius: 'radius' },
  maxRank: 4,
  cooldown: [13, 12, 11, 10],
  mana: [60, 65, 70, 75],
  windup: 0.2,
  values: {
    range: [9.5],
    radius: [2.7],
    core: [1],
    delay: [0.65],
    damage: [57, 97, 137, 177],
    power: [0.56],
    stun: [1.1, 1.25, 1.4, 1.55],
    slow: [0.3],
    slowTime: [1],
  },
  onRelease({ world, caster, x, y, value }) {
    writeStop(world, caster, x, y, value);
  },
};

/** E: dashes along a line and damages everything on it. */
export const strikethrough: AbilityDef = {
  id: 'vespera.strikethrough',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [16, 14.5, 13, 11.5],
  mana: [55],
  windup: 0,
  mobility: true,
  values: {
    range: [5.4],
    width: [1.7],
    speed: [24],
    draft: [8.5],
    damage: [52, 88, 124, 160],
    power: [0.45],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    const { x, y } = caster;
    startCharge(
      world,
      caster,
      dirX,
      dirY,
      value('range'),
      value('speed'),
      () => {},
      () => {},
    );
    const way = caster.motion ? hypot(caster.motion.toX - x, caster.motion.toY - y) : 0;
    crossOut(world, caster, dirX, dirY, way + caster.def.radius, value);
  },
};

/** Words of the same kind fan out, so that a repeated one is not wasted on the same place. */
const FAN = [0, 1, -1];

/** R: writes her last three words once more, all at once, from where she stands now. */
export const finalDraft: AbilityDef = {
  id: 'vespera.final_draft',
  targeting: { shape: 'circle', range: 'range', radius: 'radius' },
  maxRank: 3,
  cooldown: [90, 75, 60],
  mana: [100],
  windup: 0.45,
  interrupted: 0.3,
  whyNot: (_world, unit) => (sentenceOf(unit).length > 0 ? null : 'empty'),
  values: { range: [9.5], radius: [2.7], strength: [0.8, 0.95, 1.1], fan: [0.2], apart: [3] },
  onRelease({ world, caster, x, y, dirX, dirY, value }) {
    const share = value('strength');
    const used = [0, 0, 0, 0];
    burst(world, caster, 'vespera.final_draft', 3);
    for (const word of sentenceOf(caster)) {
      const place = FAN[used[word]++];
      write(world, caster, word, place, {
        x,
        y,
        dirX,
        dirY,
        share,
        fan: value('fan'),
        apart: value('apart'),
      });
    }
  },
};

interface Draft {
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  share: number;
  fan: number;
  apart: number;
}

function write(world: World, unit: Unit, word: Word, place: number, draft: Draft): void {
  const { x, y, dirX, dirY, share } = draft;
  if (word === 2) {
    const aside = place * draft.apart;
    writeStop(world, unit, x - dirY * aside, y + dirX * aside, valuesOf(unit, fullStop, 'W'), share);
    return;
  }
  const angle = Math.atan2(dirY, dirX) + place * draft.fan;
  const [ax, ay] = [Math.cos(angle), Math.sin(angle)];
  if (word === 1) writeStroke(world, unit, ax, ay, valuesOf(unit, stroke, 'Q'), share);
  else {
    const value = valuesOf(unit, strikethrough, 'E');
    burst(world, unit, 'vespera.slash', value('draft'), { x: unit.x, y: unit.y, dirX: ax, dirY: ay });
    crossOut(world, unit, ax, ay, value('draft'), value, share);
  }
}
