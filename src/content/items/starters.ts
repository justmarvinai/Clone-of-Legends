import { DT } from '../../sim/core/constants.ts';
import { addEffect, type EffectDef } from '../../sim/core/effects.ts';
import type { ItemDef } from '../../sim/core/items.ts';
import type { Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';
import { heal } from '../../sim/systems/damage.ts';
import { giveGold } from '../../sim/systems/economy.ts';
import { transform } from '../../sim/systems/items.ts';

const sap: EffectDef = {
  id: 'buff.glowroot',
  badge: 'good',
  values: { perSecond: 11 },
  onTick(world, unit, { def: { values } }) {
    if (world.tick % 30 === 0) heal(world, unit, values.perSecond / 2, unit);
  },
};

/** Badges these items hand out. */
export const starterEffects: readonly EffectDef[] = [sap];

/** Pays the support when somebody nearby gets the last hit, and grows twice while doing so. */
function satchel(stage: number): EffectDef {
  return {
    id: `wayfarers_satchel_${stage}`,
    values: { gold: [11, 13, 15][stage - 1], growAt: 450 },
    onAllyKill(world: World, unit: Unit, _ally: Unit, _victim: Unit, { state, def: { values } }) {
      giveGold(world, unit, values.gold, unit);
      state.earned = (state.earned ?? 0) + values.gold;
      if (stage === 3 || state.earned < values.growAt) return;
      const next = starters.find(({ id }) => id === `wayfarers_satchel_${stage + 1}`)!;
      transform(world, unit, stage === 1 ? 'wayfarers_satchel' : 'wayfarers_satchel_2', next);
    },
  };
}

export const starters: readonly ItemDef[] = [
  {
    id: 'apprentice_blade',
    group: 'starter',
    tags: ['attack'],
    cost: 450,
    mod: { flat: { attack: 8, health: 80, lifesteal: 0.025 } },
  },
  {
    id: 'cracked_prism',
    group: 'starter',
    tags: ['power', 'mana'],
    cost: 400,
    mod: { flat: { power: 15, health: 70, manaRegen: 0.6 } },
    effect: {
      id: 'cracked_prism',
      values: { mana: 6 },
      onKill(_world, unit, _victim, { def: { values } }) {
        unit.mana = Math.min(unit.stats.mana, unit.mana + values.mana);
      },
    },
  },
  {
    id: 'dented_shield',
    group: 'starter',
    tags: ['health', 'defence'],
    cost: 450,
    mod: { flat: { health: 110, healthRegen: 0.8 } },
    effect: {
      id: 'dented_shield',
      values: { block: 7 },
      beforeDamageTaken(_world, _unit, info, { def: { values } }) {
        if (info.cause === 'attack' && info.source.def.kind === 'champion') {
          info.amount = Math.max(info.amount * 0.25, info.amount - values.block);
        }
      },
    },
  },
  {
    id: 'trackers_knife',
    group: 'starter',
    tags: ['attack', 'power'],
    cost: 400,
    effect: {
      id: 'trackers_knife',
      values: { damage: 0.25, perCamp: 0.012, most: 0.6, heal: 0.14, perSecond: 7 },
      beforeDamageDealt(_world, unit, info, { def: { values } }) {
        if (info.target.def.kind !== 'monster') return;
        const camps = unit.hero?.camps ?? 0;
        info.amount *= 1 + Math.min(values.most, values.damage + values.perCamp * camps);
      },
      afterDamageDealt(world, unit, info, dealt, { def: { values } }) {
        if (info.target.def.kind === 'monster') heal(world, unit, dealt * values.heal, unit);
      },
      // Hunters recover between two camps.
      onTick(world, unit, { def: { values } }) {
        const last = world.unit(unit.lastDamagedBy);
        if (last?.def.kind === 'monster' && world.time - unit.lastFoughtAt < 6) {
          unit.health = Math.min(unit.stats.health, unit.health + values.perSecond * DT);
          unit.mana = Math.min(unit.stats.mana, unit.mana + values.perSecond * DT);
        }
      },
    },
  },
  {
    id: 'wayfarers_satchel',
    group: 'starter',
    tags: ['support', 'health'],
    cost: 400,
    mod: { flat: { health: 60, power: 8, healthRegen: 0.5, manaRegen: 0.5 } },
    effect: satchel(1),
  },
  {
    id: 'wayfarers_satchel_2',
    group: 'starter',
    tags: ['support', 'health'],
    cost: 0,
    mod: { flat: { health: 140, power: 15, healthRegen: 0.8, manaRegen: 0.9 } },
    effect: satchel(2),
  },
  {
    id: 'wayfarers_satchel_3',
    group: 'starter',
    tags: ['support', 'health'],
    cost: 0,
    mod: { flat: { health: 240, power: 25, healthRegen: 1.2, manaRegen: 1.5, haste: 5 } },
    effect: satchel(3),
  },
  {
    id: 'glowroot',
    group: 'consumable',
    tags: ['health'],
    cost: 50,
    stack: 4,
    active: {
      id: 'item.glowroot',
      targeting: { shape: 'self' },
      maxRank: 1,
      cooldown: [0.5],
      mana: [0],
      windup: 0,
      values: { duration: [12] },
      whyNot(_world, unit) {
        return unit.effects.some(({ key }) => key === sap.id) ? 'cooldown' : null;
      },
      onRelease({ world, caster, value }) {
        addEffect(world, caster, sap, { duration: value('duration') });
      },
    },
  },
  {
    id: 'snuffer',
    group: 'consumable',
    tags: ['support'],
    cost: 75,
    stack: 2,
    active: {
      id: 'item.snuffer',
      targeting: { shape: 'circle', range: 'range', radius: 'marker' },
      maxRank: 1,
      cooldown: [2],
      mana: [0],
      windup: 0,
      values: { range: [6.5], marker: [6.5], duration: [40] },
      onRelease({ world, caster, x, y, value }) {
        if (caster.team === 2) return;
        const spot = { x, y };
        world.grid.nearestWalkable(x, y, 0.3, spot);
        const def = caster.team === 0 ? 'snuffer.dawn' : 'snuffer.dusk';
        const placed = world.spawn({ def, team: caster.team, ...spot });
        placed.owner = caster.id;
        placed.expiresAt = world.time + value('duration');
      },
    },
  },
];

const boots = (id: string, cost: number, mod: ItemDef['mod'], rest: Partial<ItemDef> = {}): ItemDef => ({
  id,
  group: 'boots',
  tags: ['speed'],
  cost,
  mod,
  ...rest,
});

const from = ['worn_boots'];

export const allBoots: readonly ItemDef[] = [
  boots('worn_boots', 300, { flat: { moveSpeed: 0.4 } }),
  boots(
    'drillmaster_boots',
    1050,
    { flat: { moveSpeed: 0.72, armor: 22 } },
    {
      from: [...from, 'hide_wrap'],
      tags: ['speed', 'defence'],
      effect: {
        id: 'drillmaster_boots',
        values: { taken: 0.9 },
        beforeDamageTaken(_world, _unit, info, { def: { values } }) {
          if (info.cause === 'attack') info.amount *= values.taken;
        },
      },
    },
  ),
  boots(
    'pilgrim_boots',
    1100,
    { flat: { moveSpeed: 0.72, resist: 24, tenacity: 0.25 } },
    {
      from: [...from, 'woven_charm'],
      tags: ['speed', 'defence'],
    },
  ),
  boots(
    'scribes_slippers',
    950,
    { flat: { moveSpeed: 0.72, haste: 16 } },
    {
      from: [...from, 'metronome'],
      tags: ['speed', 'haste'],
    },
  ),
  boots(
    'fletchers_boots',
    1050,
    { flat: { moveSpeed: 0.72 }, percent: { attackSpeed: 0.33 } },
    {
      from: [...from, 'splitwood_limb'],
      tags: ['speed', 'attack'],
    },
  ),
  boots('ghostmarch_boots', 950, { flat: { moveSpeed: 0.98, slowResist: 0.25 } }, { from }),
];
