/** Buffs from the wild: camps, the Eclipse. */
import { alliesInCircle, effectDamage } from '../../sim/abilities/blocks.ts';
import { DT } from '../../sim/core/constants.ts';
import { addEffect, type EffectDef, removeEffect } from '../../sim/core/effects.ts';
import { heal } from '../../sim/systems/damage.ts';
import { applyStatus } from '../../sim/systems/status.ts';

/** Burning damage over time. The stacks say how much damage per second is left to deal. */
export const burning: EffectDef = {
  id: 'debuff.burning',
  badge: 'bad',
  values: { every: 0.5 },
  onTick(world, unit, effect) {
    const { every } = effect.def.values;
    if (world.time - (effect.state.at ?? effect.since) < every - DT / 2) return;
    effect.state.at = world.time;
    const source = world.unit(effect.source);
    if (!source) return;
    const amount = (effect.state.perSecond ?? 0) * every;
    effectDamage(world, source, unit, { amount, type: 'magic', visual: 'effect.burn', dirX: 0, dirY: 0 });
  },
};

const wildfire: EffectDef = {
  id: 'buff.wildfire',
  badge: 'good',
  values: { damage: 30, perLevel: 7, duration: 3, every: 8, slow: 0.08, slowPerLevel: 0.008, slowTime: 1.5 },
  afterDamageDealt(world, unit, info, _dealt, { def: { values }, state }) {
    const { target } = info;
    if (target.def.kind !== 'champion' || info.cause === 'effect' || !target.alive) return;
    const key = `on${target.id}`;
    if (world.time - (state[key] ?? -1e9) < values.every) return;
    state[key] = world.time;
    const total = values.damage + values.perLevel * unit.level;
    const burn = addEffect(world, target, burning, {
      duration: values.duration,
      source: unit,
      key: `wildfire${unit.id}`,
    });
    burn.state.perSecond = total / values.duration;
    applyStatus(world, target, 'slow', values.slowTime, unit, values.slow + values.slowPerLevel * unit.level);
  },
};

const wellspring: EffectDef = {
  id: 'buff.wellspring',
  badge: 'good',
  values: { restore: 0.18 },
  mod: { flat: { haste: 10, manaRegen: 5, healthRegen: 2 } },
  onTakedown(world, unit, _victim, { def: { values } }) {
    unit.mana = Math.min(unit.stats.mana, unit.mana + unit.stats.mana * values.restore);
    heal(world, unit, unit.stats.health * values.restore * 0.5, unit);
  },
};

/** Mosshorn heals whoever beats it. */
const moss: EffectDef = {
  id: 'buff.moss',
  badge: 'good',
  values: { share: 0.2, duration: 5 },
  onTick(world, unit, { def: { values } }) {
    if (world.tick % 30 !== 0) return;
    heal(world, unit, (unit.stats.health * values.share) / (values.duration * 2), unit);
  },
};

const eclipseMinion: EffectDef = {
  id: 'buff.eclipse.minion',
  values: { taken: 0.55 },
  mod: { percent: { attack: 0.4 }, flat: { moveSpeed: 0.5 } },
  beforeDamageTaken(_world, _unit, info, { def: { values } }) {
    if (info.source.def.kind !== 'structure') info.amount *= values.taken;
  },
};

const eclipse: EffectDef = {
  id: 'buff.eclipse',
  badge: 'good',
  values: { radius: 13 },
  mod: { flat: { attack: 12, power: 20 } },
  onTick(world, unit, { def: { values } }) {
    if ((world.tick + unit.id) % 30 !== 0) return;
    for (const ally of alliesInCircle(world, unit, unit.x, unit.y, values.radius)) {
      if (ally.def.kind === 'minion') addEffect(world, ally, eclipseMinion, { duration: 1.2, source: unit });
    }
  },
};

/** A warm wind from the Hearth carries everybody back to the lanes. It ends with the first blow, given or taken. */
const hearthwind: EffectDef = {
  id: 'buff.hearthwind',
  badge: 'good',
  values: { speed: 0.5 },
  mod: { percent: { moveSpeed: 0.5 } },
  onTick(world, unit, { key, since }) {
    if (unit.lastFoughtAt > since) removeEffect(world, unit, key);
    else if ((world.tick + unit.id) % 8 === 0 && unit.order === 'move') {
      const { x, y, facing } = unit;
      const [dirX, dirY] = [Math.cos(facing), Math.sin(facing)];
      world.emit({ type: 'burst', unit: unit.id, visual: 'buff.hearthwind', x, y, dirX, dirY, radius: 0.5 });
    }
  },
};

export const buffs: readonly EffectDef[] = [
  hearthwind,
  burning,
  wildfire,
  wellspring,
  moss,
  eclipse,
  eclipseMinion,
];
