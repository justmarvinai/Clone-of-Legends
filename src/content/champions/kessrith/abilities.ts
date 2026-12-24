import { abilityDamage, burst, enemiesOnLine } from '../../../sim/abilities/blocks.ts';
import type { AbilityDef } from '../../../sim/core/defs.ts';
import { addEffect, type EffectDef, findEffect, removeEffect } from '../../../sim/core/effects.ts';
import { hypot } from '../../../sim/core/math.ts';
import { setMod, type Unit } from '../../../sim/core/unit.ts';
import type { World } from '../../../sim/core/world.ts';
import { push, startCharge, startDash } from '../../../sim/systems/motion.ts';
import { applyStatus } from '../../../sim/systems/status.ts';
import { createZone } from '../../../sim/systems/zones.ts';
import { DARK, isGlowing, isInDark } from './guttering.ts';

/** `Unit.stance` of Kessrith. */
export const STANCE = { none: 0, snuffed: 1, worrying: 2 } as const;

/** Q: leaps at a target. Against somebody who glows, half of the cooldown comes back. */
export const lunge: AbilityDef = {
  id: 'kessrith.lunge',
  targeting: { shape: 'unit', range: 'range', side: 'enemy' },
  maxRank: 4,
  cooldown: [10, 9, 8, 7],
  mana: [35],
  windup: 0.08,
  mobility: true,
  values: {
    range: [5.6],
    speed: [21],
    damage: [50, 85, 120, 155],
    attackShare: [0.7],
    monsters: [1.35],
    refund: [0.5],
    height: [0.9],
  },
  onRelease({ world, caster, ability, target, value }) {
    if (!target?.alive) return;
    const dx = target.x - caster.x;
    const dy = target.y - caster.y;
    const gap = hypot(dx, dy) || 1;
    const reach = Math.max(0, gap - caster.def.radius - target.def.radius - 0.2);
    const seconds = Math.max(0.12, reach / value('speed'));
    const x = caster.x + (dx / gap) * reach;
    const y = caster.y + (dy / gap) * reach;
    const amount = value('damage') + value('attackShare') * caster.stats.attack;
    const factor = target.def.kind === 'monster' ? value('monsters') : 1;
    startDash(world, caster, x, y, seconds, value('height'));
    const motion = caster.motion;
    if (!motion) return;
    motion.onEnd = () => {
      // Whoever has slipped away in the meantime is not bitten.
      const away = hypot(target.x - caster.x, target.y - caster.y);
      if (!caster.alive || !target.alive || away > caster.def.radius + target.def.radius + 1.6) return;
      if (isGlowing(target)) ability.readyAt -= ability.duration * value('refund');
      abilityDamage(world, caster, target, {
        amount: amount * factor,
        type: 'physical',
        visual: 'kessrith.lunge',
        dirX: dx / gap,
        dirY: dy / gap,
      });
      bite(world, caster, target);
      caster.attackReadyAt = Math.min(caster.attackReadyAt, world.time);
    };
  },
};

/** The lamp is out: the next bite silences. */
const ambush: EffectDef = {
  id: 'kessrith.ambush',
  badge: 'good',
  values: {},
  onTick(world, unit) {
    // Lit again as soon as somebody can see it.
    if (unit.stealthUntil <= world.time && unit.stance === STANCE.snuffed) unit.stance = STANCE.none;
  },
  onAttackHit(world, unit, target) {
    if (target.def.kind !== 'structure' && target.def.kind !== 'ward') bite(world, unit, target);
  },
  onEnd(_world, unit) {
    if (unit.stance === STANCE.snuffed) unit.stance = STANCE.none;
  },
};

/** Spends the ambush on a target. */
function bite(world: World, unit: Unit, target: Unit): void {
  const waiting = findEffect(unit, ambush.id);
  if (!waiting) return;
  const { damage, silence } = waiting.state;
  removeEffect(world, unit, ambush.id);
  abilityDamage(world, unit, target, { amount: damage, type: 'physical', visual: 'kessrith.ambush' });
  applyStatus(world, target, 'silence', silence, unit);
}

/** W: puts the lamp out and vanishes, for longer when nobody was looking. */
export const snuff: AbilityDef = {
  id: 'kessrith.snuff',
  targeting: { shape: 'self' },
  maxRank: 4,
  cooldown: [18, 16.5, 15, 13.5],
  mana: [45],
  windup: 0,
  values: {
    stealth: [1.6, 1.8, 2, 2.2],
    unseen: [2],
    after: [2],
    speed: [0.2, 0.23, 0.26, 0.3],
    damage: [25, 45, 65, 85],
    attackShare: [0.3],
    silence: [0.9, 1.05, 1.2, 1.35],
  },
  onRelease({ world, caster, value }) {
    const enemies = caster.team === 0 ? 1 : 0;
    const watched = caster.team === 2 || caster.seen[enemies];
    const stealth = value('stealth') * (watched ? 1 : value('unseen'));
    caster.stealthUntil = world.time + stealth;
    caster.stance = STANCE.snuffed;
    removeEffect(world, caster, ambush.id);
    const { state, key } = addEffect(world, caster, ambush, { duration: stealth + value('after') });
    state.damage = value('damage') + value('attackShare') * caster.stats.attack;
    state.silence = value('silence');
    setMod(caster, key, { percent: { moveSpeed: value('speed') } });
  },
};

/** E: takes hold of somebody, shakes and drags them backward. */
export const worry: AbilityDef = {
  id: 'kessrith.worry',
  targeting: { shape: 'line', range: 'range', width: 'width' },
  maxRank: 4,
  cooldown: [16, 15, 14, 13],
  mana: [55],
  windup: 0.22,
  values: {
    range: [3.4],
    width: [1.5],
    hold: [0.75],
    drag: [2.6],
    bites: [3],
    damage: [22, 36, 50, 64],
    attackShare: [0.25],
  },
  onRelease({ world, caster, dirX, dirY, value }) {
    const line = [caster.x, caster.y, dirX, dirY, value('range'), value('width')] as const;
    const caught = enemiesOnLine(world, caster, ...line);
    // Champions first: nobody means to drag a minion when a champion stands behind it.
    const target = caught.find(({ def }) => def.kind === 'champion') ?? caught[0];
    if (!target) return;
    const hold = value('hold');
    const drag = value('drag');
    const amount = value('damage') + value('attackShare') * caster.stats.attack;
    const bites = value('bites');
    let done = 0;
    const until = world.time + hold;
    const hurt = () => {
      done++;
      abilityDamage(world, caster, target, {
        amount,
        type: 'physical',
        visual: 'kessrith.worry',
        dirX,
        dirY,
      });
    };
    applyStatus(world, target, 'stun', hold, caster);
    push(world, target, -dirX, -dirY, drag, hold, 0);
    const pulled = target.motion;
    if (pulled) pulled.steady = true;
    caster.stance = STANCE.worrying;
    startCharge(
      world,
      caster,
      -dirX,
      -dirY,
      drag,
      drag / hold,
      () => {
        if (done < bites && target.alive && until - world.time < hold * (1 - (done + 0.3) / bites)) hurt();
      },
      () => {
        caster.stance = STANCE.none;
        // Struck down in the middle of it: the jaws open.
        if (world.time < until - 0.05 && target.motion === pulled) {
          target.motion = null;
          for (const status of target.statuses) {
            if (status.kind === 'stun' && status.source === caster.id) status.until = world.time;
          }
        }
      },
    );
    // With a rock behind it, the hound stays where it is and holds on.
    if (caster.motion) caster.motion.duration = hold;
    caster.facing = Math.atan2(dirY, dirX);
  },
};

/** In the dark every bite goes deeper. */
const nightTeeth: EffectDef = {
  id: 'kessrith.night_teeth',
  badge: 'good',
  values: {},
  onAttackHit(world, unit, target, { state }) {
    if (target.def.kind !== 'champion' || !isInDark(world, unit, target)) return;
    abilityDamage(world, unit, target, { amount: state.damage, type: 'physical', visual: 'kessrith.night' });
  },
};

/** Eyes that do not find through the dark. */
const lost: EffectDef = {
  id: 'kessrith.lost',
  badge: 'bad',
  values: { linger: 0.3 },
  mod: { total: { sight: -0.65 } },
};

/** R: the light goes out in a wide circle. Enemies inside see only what is close. */
export const lightsOut: AbilityDef = {
  id: 'kessrith.lights_out',
  targeting: { shape: 'circle', range: 'range', radius: 'radius' },
  maxRank: 3,
  cooldown: [110, 95, 80],
  mana: [90],
  windup: 0.4,
  interrupted: 0.3,
  values: {
    range: [8],
    radius: [8.5],
    duration: [4.5, 5.25, 6],
    shade: [4],
    damage: [18, 32, 46],
    attackShare: [0.2],
  },
  onRelease({ world, caster, x, y, value }) {
    const duration = value('duration');
    burst(world, caster, 'kessrith.lights_out', value('radius'), { x, y });
    const teeth = addEffect(world, caster, nightTeeth, { duration });
    teeth.state.damage = value('damage') + value('attackShare') * caster.stats.attack;
    createZone(world, caster, {
      visual: DARK,
      x,
      y,
      radius: value('radius'),
      duration,
      shade: value('shade'),
      tick(w, zone) {
        if (w.tick % 6 !== 0) return;
        for (const foe of w.units) {
          if (!foe.alive || foe.team === caster.team || foe.stats.sight <= 0) continue;
          if (foe.def.kind === 'structure' || hypot(foe.x - x, foe.y - y) > zone.radius) continue;
          addEffect(w, foe, lost, { duration: lost.values.linger, source: caster });
        }
      },
    });
  },
};
