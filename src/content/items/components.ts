import type { ItemDef } from '../../sim/core/items.ts';
import { applyStatus } from '../../sim/systems/status.ts';

/** Healing reduction of the Rusted Pin and its four upgrades. */
export const WOUND = { strength: 0.4, seconds: 3 } as const;

/** Simple parts that bigger items are made of. */
export const components: readonly ItemDef[] = [
  { id: 'whetted_shard', group: 'component', tags: ['attack'], cost: 350, mod: { flat: { attack: 10 } } },
  {
    id: 'heavy_maul_head',
    group: 'component',
    tags: ['attack'],
    cost: 1200,
    from: ['whetted_shard', 'whetted_shard'],
    mod: { flat: { attack: 35 } },
  },
  {
    id: 'splitwood_limb',
    group: 'component',
    tags: ['speed'],
    cost: 350,
    mod: { percent: { attackSpeed: 0.13 } },
  },
  { id: 'keen_eyeglass', group: 'component', tags: ['crit'], cost: 550, mod: { flat: { crit: 0.14 } } },
  {
    id: 'barbed_tooth',
    group: 'component',
    tags: ['attack'],
    cost: 800,
    from: ['whetted_shard'],
    mod: { flat: { attack: 12, lifesteal: 0.05 } },
  },
  {
    id: 'piercers_awl',
    group: 'component',
    tags: ['attack'],
    cost: 700,
    from: ['whetted_shard'],
    mod: { flat: { attack: 10, pierce: 8 } },
  },
  { id: 'tallow_wand', group: 'component', tags: ['power'], cost: 400, mod: { flat: { power: 20 } } },
  {
    id: 'prism_core',
    group: 'component',
    tags: ['power'],
    cost: 1150,
    from: ['tallow_wand', 'tallow_wand'],
    mod: { flat: { power: 55 } },
  },
  { id: 'ink_phial', group: 'component', tags: ['mana'], cost: 350, mod: { flat: { mana: 260 } } },
  { id: 'metronome', group: 'component', tags: ['haste'], cost: 350, mod: { flat: { haste: 7 } } },
  { id: 'hide_wrap', group: 'component', tags: ['defence'], cost: 300, mod: { flat: { armor: 15 } } },
  {
    id: 'plated_vest',
    group: 'component',
    tags: ['defence'],
    cost: 800,
    from: ['hide_wrap'],
    mod: { flat: { armor: 38 } },
  },
  { id: 'woven_charm', group: 'component', tags: ['defence'], cost: 400, mod: { flat: { resist: 20 } } },
  {
    id: 'veil_cloth',
    group: 'component',
    tags: ['defence'],
    cost: 850,
    from: ['woven_charm'],
    mod: { flat: { resist: 40 } },
  },
  { id: 'ox_heart', group: 'component', tags: ['health'], cost: 450, mod: { flat: { health: 170 } } },
  {
    id: 'giants_rib',
    group: 'component',
    tags: ['health'],
    cost: 1000,
    from: ['ox_heart'],
    mod: { flat: { health: 380 } },
  },
  {
    id: 'healers_thread',
    group: 'component',
    tags: ['support'],
    cost: 400,
    mod: { flat: { healPower: 0.05, healthRegen: 1.2 } },
  },
  {
    id: 'quick_buckle',
    group: 'component',
    tags: ['speed'],
    cost: 450,
    mod: { percent: { moveSpeed: 0.05 } },
  },
  {
    id: 'rusted_pin',
    group: 'component',
    tags: ['attack', 'power', 'health'],
    cost: 800,
    from: ['metronome'],
    mod: { flat: { haste: 7, health: 80 } },
    effect: {
      id: 'rusted_pin',
      values: { strength: WOUND.strength, seconds: WOUND.seconds, every: 6 },
      // The plain pin only pricks now and then. Its upgrades do it all the time.
      afterDamageDealt(world, unit, { target, cause }, _dealt, { state, def: { values } }) {
        if (target.def.kind !== 'champion' || cause === 'effect') return;
        if (world.time - (state.at ?? -1e9) < values.every) return;
        state.at = world.time;
        applyStatus(world, target, 'wound', values.seconds, unit, values.strength);
      },
    },
  },
];
