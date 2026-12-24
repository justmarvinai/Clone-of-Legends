/** Straw figures for the training ground. Each one trains a different skill. */

import { abilityDamage } from '../../sim/abilities/blocks.ts';
import { type AbilityDef, emptyStats, type Stats, type UnitDef } from '../../sim/core/defs.ts';
import { hypot } from '../../sim/core/math.ts';
import type { Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';
import { push } from '../../sim/systems/motion.ts';
import { launchLine } from '../../sim/systems/projectiles.ts';
import { applyStatus } from '../../sim/systems/status.ts';
import { canSee } from '../../sim/systems/vision.ts';

function stats(values: Partial<Stats>): Stats {
  return { ...emptyStats(), attackSpeed: 0.7, ...values };
}

function closestChampion(world: World, unit: Unit, range: number): Unit | null {
  let best: Unit | null = null;
  let bestGap = range;
  for (const other of world.units) {
    if (!other.alive || other.team === unit.team || other.def.kind !== 'champion') continue;
    const gap = hypot(other.x - unit.x, other.y - unit.y);
    if (gap < bestGap && canSee(world, unit.team, other)) {
      best = other;
      bestGap = gap;
    }
  }
  return best;
}

/** Stands still and never falls. For testing damage and range. */
const post: UnitDef = {
  id: 'straw.post',
  kind: 'training',
  radius: 0.8,
  height: 2.5,
  base: stats({ health: 3000, armor: 30, resist: 30 }),
  growth: {},
  attack: null,
  abilities: {},
  anchored: true,
  undying: true,
  think(world, unit) {
    if (world.time - unit.lastDamagedAt > 2) unit.health = unit.stats.health;
  },
};

/** Small and fragile, in a group. For last hits and piercing shots. */
const pip: UnitDef = {
  id: 'straw.pip',
  kind: 'training',
  radius: 0.5,
  height: 1.3,
  base: stats({ health: 150, moveSpeed: 3.5 }),
  growth: {},
  attack: null,
  abilities: {},
  respawn: 4,
};

/** Walks back and forth. For aiming ahead of a moving target. */
const runner: UnitDef = {
  id: 'straw.runner',
  kind: 'training',
  radius: 0.75,
  height: 2.4,
  base: stats({ health: 900, armor: 25, resist: 30, moveSpeed: 5 }),
  growth: {},
  attack: null,
  abilities: {},
  respawn: 3,
  think(world, unit) {
    const { patrol } = unit.spawn;
    if (!patrol || unit.order === 'move') return;
    const away = hypot(unit.x - patrol[0], unit.y - patrol[1]) > 1;
    const [x, y] = away ? patrol : [unit.spawn.x, unit.spawn.y];
    world.issue(unit.id, { type: 'move', x, y });
  },
};

const BRUTE = { notice: 8, leash: 24, shove: 2.6, shoveTime: 0.3, shoveEvery: 3 };

/** Chases whoever comes close or attacks it, and shoves with every third hit. For kiting. */
const brute: UnitDef = {
  id: 'straw.brute',
  kind: 'training',
  radius: 1.1,
  height: 3.1,
  base: stats({
    health: 1500,
    armor: 35,
    resist: 30,
    attack: 48,
    attackSpeed: 0.8,
    range: 0.9,
    moveSpeed: 4.9,
  }),
  growth: {},
  attack: { windup: 0.35, projectileSpeed: 0, visual: 'straw.fist' },
  abilities: {},
  respawn: 5,
  passive: {
    id: 'straw.shove',
    values: BRUTE,
    onAttackHit(world, unit, target) {
      if (unit.attackCount % BRUTE.shoveEvery !== 0) return;
      const gap = hypot(target.x - unit.x, target.y - unit.y) || 1;
      push(
        world,
        target,
        (target.x - unit.x) / gap,
        (target.y - unit.y) / gap,
        BRUTE.shove,
        BRUTE.shoveTime,
        0.6,
      );
    },
  },
  think(world, unit) {
    const fromHome = hypot(unit.x - unit.spawn.x, unit.y - unit.spawn.y);
    if (unit.memory.returning) {
      unit.health = Math.min(unit.stats.health, unit.health + unit.stats.health * 0.04);
      if (fromHome < 1.5) unit.memory.returning = 0;
      else if (unit.order !== 'move')
        world.issue(unit.id, { type: 'move', x: unit.spawn.x, y: unit.spawn.y });
      return;
    }
    const angry = world.time - unit.lastDamagedAt < 5;
    const victim = closestChampion(world, unit, angry ? 40 : BRUTE.notice);
    if (victim && fromHome < BRUTE.leash) {
      if (unit.target !== victim.id) world.issue(unit.id, { type: 'attack', target: victim.id });
    } else if (fromHome > 1.5) {
      unit.memory.returning = 1;
    } else if (unit.order !== 'idle') {
      world.issue(unit.id, { type: 'stop' });
    }
  },
};

const bolt: AbilityDef = {
  id: 'straw.bolt',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 1,
  cooldown: [2.4],
  mana: [0],
  windup: 0.55,
  values: { range: [15], width: [1.3], speed: [16], damage: [55], slow: [0.3], slowTime: [1] },
  onRelease({ world, caster, dirX, dirY, value }) {
    const amount = value('damage');
    const slow = value('slow');
    const slowTime = value('slowTime');
    launchLine(world, caster, {
      dirX,
      dirY,
      speed: value('speed'),
      range: value('range'),
      radius: value('width') / 2,
      visual: 'straw.bolt',
      onPierce(_, __, target) {
        abilityDamage(world, caster, target, { amount, type: 'magic', visual: 'straw.bolt', dirX, dirY });
        applyStatus(world, target, 'slow', slowTime, caster, slow);
        return false;
      },
    });
  },
};

/** Fires slow bolts at champions it can see. For dodging, and for trying out the smoke. */
const sentry: UnitDef = {
  id: 'straw.sentry',
  kind: 'training',
  radius: 0.9,
  height: 3.2,
  base: stats({ health: 700, armor: 20, resist: 20 }),
  growth: {},
  attack: null,
  abilities: { Q: bolt },
  anchored: true,
  respawn: 8,
  think(world, unit) {
    const victim = closestChampion(world, unit, 14);
    if (victim && unit.abilities[0].readyAt <= world.time && !unit.cast) {
      world.issue(unit.id, { type: 'cast', slot: 'Q', x: victim.x, y: victim.y });
    }
  },
};

export const trainingUnits: readonly UnitDef[] = [post, pip, runner, brute, sentry];
