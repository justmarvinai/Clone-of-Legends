import { abilityDamage, alliesInCircle, burst, enemiesInCircle } from '../../../sim/abilities/blocks.ts';
import type { AbilityDef } from '../../../sim/core/defs.ts';
import { addEffect, type EffectDef } from '../../../sim/core/effects.ts';
import { hypot } from '../../../sim/core/math.ts';
import type { Unit } from '../../../sim/core/unit.ts';
import type { World } from '../../../sim/core/world.ts';
import { giveShield, heal } from '../../../sim/systems/damage.ts';
import { launchLine } from '../../../sim/systems/projectiles.ts';
import { applyStatus } from '../../../sim/systems/status.ts';
import { LINK, lampNear, lampsOf } from './lamps.ts';

interface Spark {
  amount: number;
  /** Gained at every lamp. */
  growth: number;
  slow: number;
  slowTime: number;
  speed: number;
  width: number;
  /** A lamp this close to the way catches the spark. */
  catch: number;
  hit: Set<number>;
  used: Set<number>;
}

/** Sends the spark on its way. It runs into the first lamp on it, and from there to the next one. */
function fly(
  world: World,
  unit: Unit,
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  range: number,
  spark: Spark,
) {
  let goal: Unit | null = null;
  let length = range;
  for (const lamp of lampsOf(world, unit)) {
    if (spark.used.has(lamp.id)) continue;
    const along = (lamp.x - x) * dirX + (lamp.y - y) * dirY;
    const aside = Math.abs((lamp.x - x) * dirY - (lamp.y - y) * dirX);
    if (along < 0 || along > length || aside > spark.catch) continue;
    goal = lamp;
    length = Math.max(0.1, along);
  }
  const shot = launchLine(world, unit, {
    dirX,
    dirY,
    speed: spark.speed,
    range: length,
    radius: spark.width / 2,
    visual: 'oona.flicker',
    onPierce(_, __, target) {
      if (spark.hit.has(target.id)) return true;
      spark.hit.add(target.id);
      const { amount } = spark;
      abilityDamage(world, unit, target, { amount, type: 'magic', visual: 'oona.flicker', dirX, dirY });
      applyStatus(world, target, 'slow', spark.slowTime, unit, spark.slow);
      return true;
    },
    onEnd() {
      if (goal?.alive) relay(world, unit, goal, spark);
    },
  });
  shot.x = x;
  shot.y = y;
}

function relay(world: World, unit: Unit, from: Unit, spark: Spark): void {
  spark.used.add(from.id);
  spark.amount *= 1 + spark.growth;
  // Whoever stood in the first part of the way can be hit once more by the stronger spark.
  spark.hit.clear();
  burst(world, unit, 'oona.relay', 1, from);
  let next: Unit | null = null;
  let nextGap = LINK;
  for (const lamp of lampsOf(world, unit)) {
    const gap = hypot(lamp.x - from.x, lamp.y - from.y);
    if (spark.used.has(lamp.id) || gap > nextGap) continue;
    next = lamp;
    nextGap = gap;
  }
  if (!next) return;
  const dirX = (next.x - from.x) / nextGap;
  const dirY = (next.y - from.y) / nextGap;
  fly(world, unit, from.x, from.y, dirX, dirY, nextGap, { ...spark, catch: 0.1 });
}

/** Q: a spark that jumps from lamp to lamp and grows with every one. */
export const flicker: AbilityDef = {
  id: 'oona.flicker',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [7, 6.5, 6, 5.5],
  mana: [40, 45, 50, 55],
  windup: 0.2,
  values: {
    range: [9],
    width: [1.3],
    speed: [23],
    damage: [55, 90, 125, 160],
    power: [0.45],
    growth: [0.2],
    slow: [0.22],
    slowTime: [1],
    catch: [1.4],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    fly(world, caster, caster.x, caster.y, dirX, dirY, value('range'), {
      amount: value('damage') + value('power') * caster.stats.power,
      growth: value('growth'),
      slow: value('slow'),
      slowTime: value('slowTime'),
      speed: value('speed'),
      width: value('width'),
      catch: value('catch'),
      hit: new Set(),
      used: new Set(),
    });
  },
};

/** W: puts up a lamp. Lamps close to each other are joined by a line that friends hurry along. */
export const lightTheWay: AbilityDef = {
  id: 'oona.light_the_way',
  targeting: { shape: 'circle', range: 'range', radius: 'radius' },
  maxRank: 4,
  cooldown: [10, 9, 8, 7],
  mana: [30],
  windup: 0.15,
  values: {
    range: [7.5],
    radius: [0.6],
    limit: [4],
    duration: [50],
    speed: [0.15, 0.2, 0.25, 0.3],
    link: [LINK],
  },
  onRelease({ world, caster, x, y, value }) {
    const own = lampsOf(world, caster);
    if (own.length >= value('limit')) world.dismiss(own[0]);
    const spot = { x, y };
    world.grid.nearestWalkable(x, y, 0.4, spot);
    const placed = world.spawn({ def: 'oona.lamp', team: caster.team, ...spot });
    placed.owner = caster.id;
    placed.expiresAt = world.time + value('duration');
  },
};

/** E: a shield for one friend, stronger near a lamp. */
export const cupTheFlame: AbilityDef = {
  id: 'oona.cup_the_flame',
  targeting: { shape: 'unit', range: 'range', side: 'friend' },
  maxRank: 4,
  cooldown: [10, 9, 8, 7],
  mana: [50, 55, 60, 65],
  windup: 0,
  values: {
    range: [8],
    shield: [55, 90, 125, 160],
    power: [0.45],
    duration: [3],
    lampRange: [6],
    lampBonus: [0.4],
  },
  onRelease({ world, caster, target, value }) {
    if (!target?.alive) return;
    const lit = lampNear(world, caster, target.x, target.y, value('lampRange')) !== null;
    const amount =
      (value('shield') + value('power') * caster.stats.power) * (lit ? 1 + value('lampBonus') : 1);
    giveShield(world, target, amount, value('duration'), caster);
    burst(world, caster, lit ? 'oona.cup_bright' : 'oona.cup', 1.4, target);
  },
};

/** Sees nothing but the glare. */
const dazzled: EffectDef = {
  id: 'oona.dazzled',
  badge: 'bad',
  values: {},
  mod: { total: { sight: -0.7 } },
};

/** R: every lamp flares up. Friends are healed, enemies who look into the light are blinded. */
export const festivalNight: AbilityDef = {
  id: 'oona.festival_night',
  targeting: { shape: 'self' },
  maxRank: 3,
  cooldown: [120, 105, 90],
  mana: [100],
  windup: 0.5,
  interrupted: 0.3,
  values: {
    radius: [6.5],
    heal: [110, 180, 250],
    healPower: [0.4],
    more: [0.2],
    damage: [60, 105, 150],
    power: [0.35],
    blind: [1.25, 1.5, 1.75],
  },
  onRelease({ world, caster, value }) {
    const radius = value('radius');
    const lights = [caster, ...lampsOf(world, caster)];
    const friends = new Map<Unit, number>();
    const enemies = new Map<Unit, boolean>();
    for (const light of lights) {
      burst(world, caster, 'oona.festival', radius, light);
      for (const ally of alliesInCircle(world, caster, light.x, light.y, radius)) {
        if (ally.def.kind === 'champion') friends.set(ally, (friends.get(ally) ?? 0) + 1);
      }
      for (const foe of enemiesInCircle(world, caster, light.x, light.y, radius)) {
        enemies.set(foe, (enemies.get(foe) ?? false) || looksAt(foe, light));
      }
    }
    const healing = value('heal') + value('healPower') * caster.stats.power;
    for (const [ally, count] of friends)
      heal(world, ally, healing * (1 + value('more') * (count - 1)), caster);
    const amount = value('damage') + value('power') * caster.stats.power;
    for (const [foe, blinded] of enemies) {
      abilityDamage(world, caster, foe, { amount, type: 'magic', visual: 'oona.festival', area: true });
      if (!blinded || !foe.alive) continue;
      applyStatus(world, foe, 'disarm', value('blind'), caster);
      addEffect(world, foe, dazzled, { duration: value('blind'), source: caster });
    }
  },
};

/** Turning away in time saves the eyes. */
function looksAt(unit: Unit, { x, y }: Unit): boolean {
  return (x - unit.x) * Math.cos(unit.facing) + (y - unit.y) * Math.sin(unit.facing) > 0;
}
