import { abilityDamage, burst, enemiesInCone } from '../../../sim/abilities/blocks.ts';
import type { AbilityDef } from '../../../sim/core/defs.ts';
import { addEffect, type EffectDef, findEffect, removeEffect } from '../../../sim/core/effects.ts';
import { setMark } from '../../../sim/core/marks.ts';
import { hypot } from '../../../sim/core/math.ts';
import { setMod } from '../../../sim/core/unit.ts';
import { createBarrier } from '../../../sim/systems/barriers.ts';
import { strike } from '../../../sim/systems/combat.ts';
import { push } from '../../../sim/systems/motion.ts';
import { launchLine } from '../../../sim/systems/projectiles.ts';
import { applyStatus } from '../../../sim/systems/status.ts';
import { MOST_STEAM, setSteam, steamOf } from './steam.ts';

/** `Unit.stance` of Okko. */
export const STANCE = { none: 0, launch: 1 } as const;

/** Glowing rivets stick in the armor and soften it. */
export const softened: EffectDef = {
  id: 'okko.softened',
  badge: 'bad',
  values: {},
  mod: { total: { armor: -0.06 } },
  maxStacks: 5,
  onTick: (_world, unit, { stacks }) => setMark(unit, 'rivets', stacks),
  onEnd: (_world, unit) => setMark(unit, 'rivets', 0),
};

const loaded: EffectDef = {
  id: 'okko.loaded',
  badge: 'good',
  values: {},
  onAttackHit(world, unit, target, effect) {
    const { state } = effect;
    if (target.def.kind === 'ward') return;
    abilityDamage(world, unit, target, { amount: state.damage, type: 'physical', visual: 'okko.rivet' });
    if (target.def.kind !== 'structure' && target.alive)
      addEffect(world, target, softened, { duration: state.lasts, source: unit });
    if (--state.left <= 0) removeEffect(world, unit, effect.key);
  },
};

/** Q: the next rivets come out glowing. */
export const hotRivets: AbilityDef = {
  id: 'okko.hot_rivets',
  targeting: { shape: 'self' },
  maxRank: 4,
  cooldown: [12, 11, 10, 9],
  mana: [35],
  windup: 0,
  values: {
    count: [5],
    duration: [6],
    lasts: [4],
    softer: [0.06],
    damage: [14, 24, 34, 44],
    attackShare: [0.12],
  },
  onRelease({ world, caster, value }) {
    removeEffect(world, caster, loaded.id);
    const { state } = addEffect(world, caster, loaded, { duration: value('duration') });
    state.left = value('count');
    state.lasts = value('lasts');
    state.damage = value('damage') + value('attackShare') * caster.stats.attack;
    caster.attackReadyAt = Math.min(caster.attackReadyAt, world.time);
    burst(world, caster, 'okko.load', 1.2);
  },
};

/** W: a steel plate that stops everything that is shot at it from the front. */
export const bulkhead: AbilityDef = {
  id: 'okko.bulkhead',
  targeting: { shape: 'gate', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [21, 19, 17, 15],
  mana: [60],
  windup: 0.12,
  values: { range: [2.6], width: [4.4], duration: [2, 2.3, 2.6, 2.9] },
  onRelease({ world, caster, x, y, dirX, dirY, value }) {
    createBarrier(world, caster, {
      visual: 'okko.bulkhead',
      x,
      y,
      dirX,
      dirY,
      width: value('width'),
      duration: value('duration'),
      screen: true,
    });
  },
};

/** E: opens the valve. The more pressure there was, the further everybody flies. */
export const vent: AbilityDef = {
  id: 'okko.vent',
  targeting: { shape: 'cone', range: 'range', spread: 'spread' },
  maxRank: 4,
  cooldown: [16, 15, 14, 13],
  mana: [50],
  windup: 0.15,
  values: {
    range: [4.8],
    spread: [1.6],
    damage: [45, 75, 105, 135],
    attackShare: [0.4],
    steamDamage: [0.06],
    push: [1.5],
    steamPush: [0.28],
    slow: [0.35],
    slowTime: [1.25],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    const steam = steamOf(caster);
    const amount =
      (value('damage') + value('attackShare') * caster.stats.attack) * (1 + value('steamDamage') * steam);
    const length = value('push') + value('steamPush') * steam;
    burst(world, caster, 'okko.vent', value('range') * (0.75 + (steam / MOST_STEAM) * 0.25));
    for (const target of enemiesInCone(world, caster, dirX, dirY, value('range'), value('spread'))) {
      const gap = hypot(target.x - caster.x, target.y - caster.y) || 1;
      const [x, y] = [(target.x - caster.x) / gap, (target.y - caster.y) / gap];
      const hit = { type: 'physical', visual: 'okko.vent', area: true, dirX: x, dirY: y } as const;
      abilityDamage(world, caster, target, { ...hit, amount });
      push(world, target, x, y, length, 0.3, 0.3);
      applyStatus(world, target, 'slow', value('slowTime'), caster, value('slow'));
    }
    // On Launch Day the boiler never runs dry.
    if (caster.stance !== STANCE.launch) setSteam(caster, 0, world.time);
  },
};

/** Everything he has: rivets that fly on, and feet that do not stop. */
const launching: EffectDef = {
  id: 'okko.launching',
  badge: 'good',
  values: {},
  onTick(world, unit) {
    unit.strafing = true;
    setSteam(unit, MOST_STEAM, world.time);
  },
  onAttackLaunch(world, unit, target, crit, { state }) {
    const gap = hypot(target.x - unit.x, target.y - unit.y) || 1;
    const [dirX, dirY] = [(target.x - unit.x) / gap, (target.y - unit.y) / gap];
    launchLine(world, unit, {
      dirX,
      dirY,
      speed: state.speed,
      range: Math.max(gap, unit.stats.range + unit.def.radius) + state.further,
      radius: state.width / 2,
      visual: 'okko.launch',
      onPierce(w, shot, struck) {
        // The first one feels the attack with everything that belongs to it.
        strike(w, unit, struck, crit, 'okko.launch', shot.hits.length > 1 ? state.behind : 1);
        return true;
      },
    });
    // Buildings are no target for shots that fly on, so the rivet for them takes the usual way.
    if (target.def.kind === 'structure' || target.def.kind === 'ward')
      strike(world, unit, target, crit, 'okko.launch');
    return true;
  },
  onEnd(_world, unit) {
    unit.strafing = false;
    if (unit.stance === STANCE.launch) unit.stance = STANCE.none;
  },
};

/** R: for some seconds he fires while he walks, and every rivet flies through everybody. */
export const launchDay: AbilityDef = {
  id: 'okko.launch_day',
  targeting: { shape: 'self' },
  maxRank: 3,
  cooldown: [100, 85, 70],
  mana: [100],
  windup: 0.3,
  interrupted: 0.3,
  values: {
    duration: [6, 7, 8],
    speed: [42],
    width: [0.9],
    further: [3.5],
    behind: [0.6, 0.7, 0.8],
    attackSpeed: [0.15, 0.25, 0.35],
    slower: [0.2],
  },
  onRelease({ world, caster, value }) {
    const { state, key } = addEffect(world, caster, launching, { duration: value('duration') });
    for (const name of ['speed', 'width', 'further', 'behind']) state[name] = value(name);
    setMod(caster, key, { percent: { attackSpeed: value('attackSpeed'), moveSpeed: -value('slower') } });
    caster.stance = STANCE.launch;
    caster.attackReadyAt = Math.min(caster.attackReadyAt, world.time);
    burst(world, caster, 'okko.launch_day', 3);
  },
};

export const isLaunching = (unit: Parameters<typeof findEffect>[0]) =>
  findEffect(unit, launching.id) !== undefined;
