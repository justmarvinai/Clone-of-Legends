import { abilityDamage, enemiesOnLine } from '../../../sim/abilities/blocks.ts';
import type { AbilityDef } from '../../../sim/core/defs.ts';
import { addEffect, type EffectDef, findEffect, removeEffect } from '../../../sim/core/effects.ts';
import { hypot } from '../../../sim/core/math.ts';
import { setMod } from '../../../sim/core/unit.ts';
import { cooldownOf } from '../../../sim/systems/casting.ts';
import { dealDamage, mitigation } from '../../../sim/systems/damage.ts';
import { startCharge } from '../../../sim/systems/motion.ts';
import { applyStatus } from '../../../sim/systems/status.ts';
import { addDebt, isForeclosed, PAYMENT, writtenShare } from './ledger.ts';

/** `Unit.stance` of Ysolde. */
export const STANCE = { none: 0, escrow: 1 } as const;

/** Keeps the ability open for the next thrust. When it ends, the rest of the cooldown runs. */
const series: EffectDef = {
  id: 'ysolde.series',
  values: {},
  onTick(world, unit, { until, state }) {
    unit.memory.gauge = Math.max(0, (until - world.time) / state.span);
  },
  onEnd(world, unit, { state }) {
    unit.memory.gauge = 0;
    const thrust = unit.abilities.find(({ def }) => def === itemize);
    if (!thrust) return;
    thrust.duration = world.noCooldowns(unit) ? 0 : cooldownOf(unit, thrust);
    thrust.readyAt = Math.max(world.time, state.began + thrust.duration);
  },
};

/** Q: a short thrust, up to three in a row. A thrust into a new direction strikes harder. */
export const itemize: AbilityDef = {
  id: 'ysolde.itemize',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [11, 10, 9, 8],
  mana: [20],
  windup: 0.12,
  mobility: true,
  values: {
    range: [4.4],
    width: [1.5],
    step: [2.7],
    speed: [18],
    damage: [18, 36, 54, 72],
    attackShare: [0.6],
    thrusts: [3],
    open: [3.2],
    pause: [0.3],
    turn: [0.7],
    newWay: [1.35],
  },
  onRelease({ world, caster, ability, dirX, dirY, value }) {
    const angle = Math.atan2(dirY, dirX);
    const old = findEffect(caster, series.id);
    const count = (old?.state.count ?? 0) + 1;
    let factor = 1;
    if (old) {
      const turned = Math.abs(
        Math.atan2(Math.sin(angle - old.state.angle), Math.cos(angle - old.state.angle)),
      );
      if (turned >= value('turn')) factor = value('newWay');
    }
    const strong = factor > 1;
    const visual = strong ? 'ysolde.crosscut' : 'ysolde.itemize';
    const amount = (value('damage') + value('attackShare') * caster.stats.attack) * factor;
    for (const target of enemiesOnLine(
      world,
      caster,
      caster.x,
      caster.y,
      dirX,
      dirY,
      value('range'),
      value('width'),
    )) {
      abilityDamage(world, caster, target, { amount, type: 'physical', visual, dirX, dirY, area: true });
    }
    startCharge(world, caster, dirX, dirY, value('step'), value('speed'), nothing, nothing);
    const span = value('open');
    const next = addEffect(world, caster, series, { duration: span });
    next.state.span = span;
    next.state.began ??= world.time;
    next.state.count = count;
    next.state.angle = angle;
    next.until = world.time + span;
    if (count >= value('thrusts')) removeEffect(world, caster, series.id);
    else {
      ability.duration = value('pause');
      ability.readyAt = world.time + value('pause');
    }
  },
};

const nothing = () => {};

/** Half of what comes in is written down instead, and paid in small parts afterwards. */
const deferral: EffectDef = {
  id: 'ysolde.escrow',
  badge: 'good',
  values: { share: 0.5, every: 0.25 },
  onStart(_world, unit, { state }) {
    unit.stance = STANCE.escrow;
    state.owed = 0;
  },
  beforeDamageTaken(_world, unit, info, { state, def: { values } }) {
    if (info.visual === PAYMENT) return;
    const { stats } = info.source;
    const kept = info.amount * values.share;
    info.amount -= kept;
    const through =
      info.type === 'true'
        ? 1
        : info.type === 'physical'
          ? mitigation(unit.stats.armor, stats.piercePercent, stats.pierce)
          : mitigation(unit.stats.resist, stats.magicPiercePercent, stats.magicPierce);
    state.owed += kept * through;
    if (info.source.def.kind === 'champion' || !state.creditor) state.creditor = info.source.id;
  },
  onEnd(world, unit, { state }) {
    if (unit.stance === STANCE.escrow) unit.stance = STANCE.none;
    if (!unit.alive || state.owed < 1) return;
    const debt = addEffect(world, unit, instalments, { duration: state.over });
    const source = world.unit(state.creditor);
    debt.state.creditor = source?.id ?? unit.id;
    debt.state.part = (debt.state.part ?? 0) + state.owed / (state.over / 0.25);
    debt.state.next ??= world.time + 0.25;
  },
};

const instalments: EffectDef = {
  id: 'ysolde.instalments',
  badge: 'bad',
  values: { every: 0.25 },
  onTick(world, unit, { state, def: { values } }) {
    if (world.time < state.next) return;
    state.next += values.every;
    dealDamage(world, {
      source: world.unit(state.creditor) ?? unit,
      target: unit,
      amount: state.part,
      type: 'true',
      cause: 'effect',
      crit: false,
      area: false,
      visual: PAYMENT,
      dirX: 0,
      dirY: 0,
    });
  },
  /** With one of the debtors gone, nobody is left to pay. */
  onTakedown(world, unit, _victim, { key }) {
    removeEffect(world, unit, key);
  },
};

/** W: for a moment half of all damage is postponed. A takedown cancels what is still open. */
export const escrow: AbilityDef = {
  id: 'ysolde.escrow',
  targeting: { shape: 'self' },
  maxRank: 4,
  cooldown: [16, 14, 12, 10],
  mana: [40],
  windup: 0,
  values: { duration: [1.5, 1.75, 2, 2.25], share: [0.5], over: [4] },
  onRelease({ world, caster, value }) {
    const effect = addEffect(world, caster, deferral, { duration: value('duration') });
    effect.state.over = value('over');
  },
};

/** Two quick blows. The second one slows, more so whoever owes a lot. */
const due: EffectDef = {
  id: 'ysolde.interest',
  badge: 'good',
  values: { attacks: 2 },
  onAttackHit(world, unit, target, effect) {
    const { state } = effect;
    if (target.def.kind === 'structure' || target.def.kind === 'ward') return;
    abilityDamage(world, unit, target, { amount: state.damage, type: 'physical', visual: 'ysolde.interest' });
    state.count = (state.count ?? 0) + 1;
    if (state.count < effect.def.values.attacks) return;
    const slow = state.slow + state.debtSlow * writtenShare(world, unit, target);
    applyStatus(world, target, 'slow', state.slowTime, unit, slow);
    removeEffect(world, unit, effect.key);
  },
};

/** E: the next two attacks are faster, and the second one slows. */
export const interest: AbilityDef = {
  id: 'ysolde.interest',
  targeting: { shape: 'self' },
  maxRank: 4,
  cooldown: [11, 10, 9, 8],
  mana: [35],
  windup: 0,
  values: {
    duration: [4],
    attackSpeed: [0.6, 0.75, 0.9, 1.05],
    damage: [15, 30, 45, 60],
    slow: [0.25],
    debtSlow: [0.35],
    slowTime: [1.5],
  },
  onRelease({ world, caster, value }) {
    removeEffect(world, caster, due.id);
    const { state, key } = addEffect(world, caster, due, { duration: value('duration') });
    for (const name of ['damage', 'slow', 'debtSlow', 'slowTime']) state[name] = value(name);
    setMod(caster, key, { percent: { attackSpeed: value('attackSpeed') } });
    caster.attackReadyAt = Math.min(caster.attackReadyAt, world.time);
  },
};

const foreclosed: EffectDef = {
  id: 'ysolde.foreclosure',
  badge: 'bad',
  values: {},
};

/** While she chases the marked one, nothing slows her. */
const pursuit: EffectDef = {
  id: 'ysolde.pursuit',
  badge: 'good',
  values: {},
  onTick(world, unit, { state, key }) {
    const target = world.unit(state.target);
    if (!target?.alive || !isForeclosed(unit, target)) {
      removeEffect(world, unit, key);
      return;
    }
    const gap = hypot(target.x - unit.x, target.y - unit.y) || 1;
    const toward =
      ((target.x - unit.x) * Math.cos(unit.facing) + (target.y - unit.y) * Math.sin(unit.facing)) / gap;
    const chasing = toward > 0.5 ? 1 : 0;
    if (chasing === (state.chasing ?? 0)) return;
    state.chasing = chasing;
    setMod(unit, key, chasing ? { percent: { moveSpeed: state.speed } } : null);
    if (chasing) for (const status of unit.statuses) if (status.kind === 'slow') status.until = world.time;
  },
  onControlled(_world, _unit, _source, control, { state }) {
    if (state.chasing && control.kind === 'slow') control.duration = 0;
  },
};

/** R: calls in everything at once. The debt of one champion no longer lapses and counts twice. */
export const foreclosure: AbilityDef = {
  id: 'ysolde.foreclosure',
  targeting: { shape: 'unit', range: 'range', side: 'rival' },
  maxRank: 3,
  cooldown: [100, 85, 70],
  mana: [80],
  windup: 0.3,
  interrupted: 0.3,
  values: {
    range: [8],
    duration: [10],
    damage: [80, 145, 210],
    attackShare: [0.6],
    debt: [0.4],
    speed: [0.15, 0.2, 0.25],
  },
  onRelease({ world, caster, target, value, dirX, dirY }) {
    if (!target?.alive) return;
    const duration = value('duration');
    addEffect(world, target, foreclosed, { duration, source: caster });
    const { state } = addEffect(world, caster, pursuit, { duration });
    state.target = target.id;
    state.speed = value('speed');
    const amount = value('damage') + value('attackShare') * caster.stats.attack;
    abilityDamage(world, caster, target, {
      amount,
      type: 'physical',
      visual: 'ysolde.foreclosure',
      dirX,
      dirY,
    });
    const book = findEffect(caster, 'passive');
    if (book && target.alive) addDebt(world, caster, book.state, target, amount * value('debt'));
  },
};
