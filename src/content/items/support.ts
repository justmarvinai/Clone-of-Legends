/** Finished items for supports. */
import { alliesInCircle, boost, effectDamage } from '../../sim/abilities/blocks.ts';
import { addEffect, type EffectDef, findEffect, removeEffect, setStacks } from '../../sim/core/effects.ts';
import type { ItemDef } from '../../sim/core/items.ts';
import { heal } from '../../sim/systems/damage.ts';
import { createZone, insideZone } from '../../sim/systems/zones.ts';

const sheltered: EffectDef = {
  id: 'buff.umbrella',
  badge: 'good',
  values: { taken: 0.7 },
  beforeDamageTaken(_world, _unit, info, { def: { values } }) {
    if (info.area) info.amount *= values.taken;
  },
};

const lullaby: EffectDef = {
  id: 'buff.lullaby',
  badge: 'good',
  values: { damage: 14, share: 0.12, mana: 10 },
  maxStacks: 3,
  onAttackHit(world, unit, target, effect) {
    const { values } = effect.def;
    const singer = world.unit(effect.source);
    if (!singer || target.def.kind === 'structure' || target.def.kind === 'ward') return;
    const amount = values.damage + singer.stats.power * values.share;
    effectDamage(world, unit, target, { amount, type: 'magic', visual: 'item.lullaby' });
    singer.mana = Math.min(singer.stats.mana, singer.mana + values.mana);
    if (effect.stacks > 1) setStacks(unit, effect, effect.stacks - 1);
    else removeEffect(world, unit, effect.key);
  },
};

/** A knot between two allies. Both carry one that points to the other. */
const knot: EffectDef = {
  id: 'buff.tether',
  badge: 'good',
  values: { speed: 0.4, seconds: 1.6 },
  onControlled(world, _unit, source, control, effect) {
    const friend = world.unit(effect.source);
    if (!friend?.alive || source.team === friend.team || control.kind === 'slow') return;
    const { values } = effect.def;
    boost(world, friend, 'tether.pull', { percent: { moveSpeed: values.speed } }, values.seconds);
  },
};

const drumming: EffectDef = {
  id: 'buff.drum',
  badge: 'good',
  values: { radius: 11, speed: 0.25, own: 0.12, linger: 0.4 },
  onTick(world, unit, { def: { values } }) {
    if (world.tick % 6 !== 0) return;
    for (const ally of alliesInCircle(world, unit, unit.x, unit.y, values.radius)) {
      if (ally.def.kind !== 'champion') continue;
      // Full speed only for those who walk the same way.
      const together = Math.max(0, Math.cos(ally.facing - unit.facing));
      const speed = ally === unit ? values.own : values.speed * together;
      if (ally.moving && speed > 0.02) {
        boost(world, ally, 'drum.march', { percent: { moveSpeed: speed } }, values.linger, unit);
      }
    }
  },
};

/** Badges these items hand out. */
export const supportEffects: readonly EffectDef[] = [sheltered, lullaby, knot, drumming];

export const supportItems: readonly ItemDef[] = [
  {
    id: 'shared_umbrella',
    group: 'finished',
    tags: ['support', 'health', 'defence'],
    cost: 2300,
    from: ['ox_heart', 'hide_wrap', 'woven_charm'],
    mod: { flat: { health: 300, armor: 30, resist: 30 } },
    active: {
      id: 'item.shared_umbrella',
      targeting: { shape: 'self' },
      maxRank: 1,
      cooldown: [75],
      mana: [0],
      windup: 0,
      values: { radius: [4.2], duration: [3] },
      onRelease({ world, caster, value }) {
        createZone(world, caster, {
          visual: 'item.umbrella',
          x: caster.x,
          y: caster.y,
          radius: value('radius'),
          duration: value('duration'),
          tick: (w, zone) => {
            for (const ally of alliesInCircle(w, caster, zone.x, zone.y, zone.radius)) {
              addEffect(w, ally, sheltered, { duration: 0.1, source: caster });
            }
          },
        });
      },
    },
  },
  {
    id: 'lullaby_chain',
    group: 'finished',
    tags: ['support', 'power', 'haste'],
    cost: 2300,
    from: ['healers_thread', 'tallow_wand', 'metronome'],
    mod: { flat: { power: 35, haste: 15, manaRegen: 2, healPower: 0.08 } },
    effect: {
      id: 'lullaby_chain',
      values: { duration: 6, notes: 3 },
      onHelp(world, unit, target, _amount, { def: { values } }) {
        if (target === unit || target.def.kind !== 'champion') return;
        const note = addEffect(world, target, lullaby, { duration: values.duration, source: unit });
        if (note.stacks !== values.notes) setStacks(target, note, values.notes);
      },
    },
  },
  {
    id: 'pilgrims_kettle',
    group: 'finished',
    tags: ['support', 'health', 'haste'],
    cost: 2200,
    from: ['healers_thread', 'ox_heart', 'metronome'],
    mod: { flat: { health: 300, haste: 15, healPower: 0.08 } },
    active: {
      id: 'item.pilgrims_kettle',
      targeting: { shape: 'circle', range: 'range', radius: 'radius' },
      maxRank: 1,
      cooldown: [75],
      mana: [0],
      windup: 0,
      values: { range: [4], radius: [1.5], duration: [25], cups: [4], heal: [70], perLevel: [11] },
      onRelease({ world, caster, x, y, value }) {
        const amount = value('heal') + value('perLevel') * caster.level;
        const drunk = new Set<number>();
        const cups = value('cups');
        createZone(world, caster, {
          visual: 'item.kettle',
          x,
          y,
          radius: value('radius'),
          duration: value('duration'),
          tick: (w, zone) => {
            for (const ally of w.units) {
              if (ally.team !== caster.team || ally.def.kind !== 'champion' || !ally.alive) continue;
              if (drunk.has(ally.id) || ally.health > ally.stats.health - amount * 0.5) continue;
              if (!insideZone(zone, ally)) continue;
              drunk.add(ally.id);
              heal(w, ally, amount, caster);
              if (drunk.size >= cups) zone.until = w.time;
            }
          },
        });
      },
    },
  },
  {
    id: 'tether_knot',
    group: 'finished',
    tags: ['support', 'health', 'defence', 'haste'],
    cost: 2200,
    from: ['ox_heart', 'hide_wrap', 'hide_wrap', 'metronome'],
    mod: { flat: { health: 250, armor: 40, haste: 15 } },
    active: {
      id: 'item.tether_knot',
      targeting: { shape: 'unit', range: 'range', side: 'ally' },
      maxRank: 1,
      cooldown: [20],
      mana: [0],
      windup: 0,
      values: { range: [10], duration: [180] },
      onRelease({ world, caster, target, value }) {
        if (!target) return;
        const old = world.unit(caster.memory.knot ?? 0);
        if (old && old !== target && findEffect(old, knot.id)?.source === caster.id) {
          removeEffect(world, old, knot.id);
        }
        caster.memory.knot = target.id;
        for (const [one, other] of [
          [caster, target],
          [target, caster],
        ]) {
          addEffect(world, one, knot, { duration: value('duration'), source: other });
        }
      },
    },
  },
  {
    id: 'marchers_drum',
    group: 'finished',
    tags: ['support', 'health', 'defence', 'haste'],
    cost: 2200,
    from: ['ox_heart', 'woven_charm', 'quick_buckle'],
    mod: { flat: { health: 250, resist: 25, haste: 15 }, percent: { moveSpeed: 0.04 } },
    active: {
      id: 'item.marchers_drum',
      targeting: { shape: 'self' },
      maxRank: 1,
      cooldown: [70],
      mana: [0],
      windup: 0,
      values: { duration: [6] },
      onRelease({ world, caster, value }) {
        addEffect(world, caster, drumming, { duration: value('duration') });
      },
    },
  },
];
