/** Finished items for mages. */
import { effectDamage, enemiesInCircle } from '../../sim/abilities/blocks.ts';
import { atRank } from '../../sim/core/defs.ts';
import type { ItemDef } from '../../sim/core/items.ts';
import { setMod } from '../../sim/core/unit.ts';
import { createBarrier } from '../../sim/systems/barriers.ts';
import { heal } from '../../sim/systems/damage.ts';
import { applyStatus, hasStatus } from '../../sim/systems/status.ts';
import { createZone } from '../../sim/systems/zones.ts';
import { WOUND } from './components.ts';

export const mageItems: readonly ItemDef[] = [
  {
    id: 'crown_of_noon',
    group: 'finished',
    tags: ['power'],
    cost: 3400,
    from: ['prism_core', 'prism_core'],
    mod: { flat: { power: 110 } },
    effect: {
      id: 'crown_of_noon',
      values: { most: 0.3, climb: 12 },
      onStart(world, _unit, { state }) {
        state.hitAt = world.time;
      },
      afterDamageTaken(world, _unit, { source }, _dealt, { state }) {
        if (source.def.kind === 'champion') state.hitAt = world.time;
      },
      onTick(world, unit, { key, state, def: { values } }) {
        if (world.tick % 15 !== 0) return;
        const share = Math.min(1, (world.time - state.hitAt) / values.climb);
        // Whole percent steps, so that the stats are not recomputed all the time.
        const bonus = Math.round(share * values.most * 100) / 100;
        if (bonus === state.bonus) return;
        state.bonus = bonus;
        setMod(unit, key, { total: { power: bonus } });
      },
    },
  },
  {
    id: 'slowburn_censer',
    group: 'finished',
    tags: ['power', 'health'],
    cost: 3000,
    from: ['prism_core', 'ox_heart', 'tallow_wand'],
    mod: { flat: { power: 75, health: 250 } },
    effect: {
      id: 'slowburn_censer',
      values: { radius: 1.8, duration: 3, every: 0.5, damage: 9, share: 0.045, pause: 1 },
      afterDamageDealt(world, unit, { cause, area, target }, _dealt, { state, def: { values } }) {
        if (cause !== 'ability' || !area || world.time - (state.at ?? -1e9) < values.pause) return;
        state.at = world.time;
        const amount = values.damage + unit.stats.power * values.share;
        let next = world.time + values.every;
        createZone(world, unit, {
          visual: 'item.embers',
          x: target.x,
          y: target.y,
          radius: values.radius,
          duration: values.duration,
          tick: (w, zone) => {
            if (w.time < next) return;
            next += values.every;
            for (const other of enemiesInCircle(w, unit, zone.x, zone.y, zone.radius)) {
              effectDamage(w, unit, other, { amount, type: 'magic', visual: 'effect.burn', area: true });
            }
          },
        });
      },
    },
  },
  {
    id: 'struck_tuning_fork',
    group: 'finished',
    tags: ['power', 'mana', 'haste'],
    cost: 2900,
    from: ['prism_core', 'ink_phial', 'metronome', 'tallow_wand'],
    mod: { flat: { power: 85, mana: 500, haste: 20 } },
    effect: {
      id: 'struck_tuning_fork',
      values: { within: 5, larger: 0.2 },
      onCast(world, unit, { slot }, { state, def: { values } }) {
        if (!'QWER'.includes(slot)) return;
        state[slot] = world.time;
        const recent = [...'QWER'].filter((other) => world.time - (state[other] ?? -1e9) < values.within);
        const rings = recent.length === 2;
        // The third one spends it.
        if (recent.length > 2) for (const other of 'QWER') state[other] = -1e9;
        for (const other of 'QWER') {
          unit.memory[`larger${other}`] = rings && !recent.includes(other) ? values.larger : 0;
        }
        state.until = world.time + values.within;
      },
      onTick(world, unit, { state }) {
        if (!state.until || world.time < state.until) return;
        state.until = 0;
        for (const slot of 'QWER') unit.memory[`larger${slot}`] = 0;
      },
      onEnd(_world, unit) {
        for (const slot of 'QWER') unit.memory[`larger${slot}`] = 0;
      },
    },
  },
  {
    id: 'rimeglass',
    group: 'finished',
    tags: ['power', 'health'],
    cost: 2700,
    from: ['prism_core', 'ox_heart'],
    mod: { flat: { power: 70, health: 350 } },
    effect: {
      id: 'rimeglass',
      values: { shorter: 0.3, duration: 3 },
      afterDamageDealt(world, unit, { cause, target }, _dealt, { def: { values } }) {
        if (cause === 'effect' || !hasStatus(target, 'slow')) return;
        applyStatus(world, target, 'hobble', values.duration, unit, values.shorter);
      },
    },
  },
  {
    id: 'cleanlight_lens',
    group: 'finished',
    tags: ['power'],
    cost: 2900,
    from: ['prism_core', 'tallow_wand'],
    family: 'magicPierce',
    mod: { flat: { power: 75, magicPiercePercent: 0.4 } },
  },
  {
    id: 'folding_screen',
    group: 'finished',
    tags: ['power', 'defence'],
    cost: 3000,
    from: ['prism_core', 'plated_vest'],
    mod: { flat: { power: 85, armor: 45 } },
    active: {
      id: 'item.folding_screen',
      targeting: { shape: 'line', range: 'gap', width: 'span' },
      maxRank: 1,
      cooldown: [90],
      mana: [0],
      windup: 0,
      values: { gap: [1.3], span: [3.8], duration: [1.5] },
      onRelease({ world, caster, dirX, dirY, value }) {
        const seconds = value('duration');
        createBarrier(world, caster, {
          visual: 'item.screen',
          x: caster.x + dirX * value('gap'),
          y: caster.y + dirY * value('gap'),
          dirX,
          dirY,
          width: value('span'),
          duration: seconds,
          screen: true,
        });
        // The own decision, so nothing shortens it.
        const until = world.time + seconds;
        caster.statuses.push({ kind: 'root', source: caster.id, until, strength: 1 });
        world.emit({ type: 'status', unit: caster.id, kind: 'root', duration: seconds });
      },
    },
  },
  {
    id: 'tidal_ledger',
    group: 'finished',
    tags: ['power', 'mana', 'health'],
    cost: 2700,
    from: ['tallow_wand', 'tallow_wand', 'ink_phial', 'ox_heart'],
    mod: { flat: { power: 65, mana: 700, health: 300 } },
    effect: {
      id: 'tidal_ledger',
      values: { share: 0.35 },
      onCast(world, unit, { def, rank }, { def: { values } }) {
        heal(world, unit, atRank(def.mana, rank) * values.share, unit);
      },
    },
  },
  {
    id: 'wormwood_vial',
    group: 'finished',
    tags: ['power', 'health', 'haste'],
    cost: 2600,
    from: ['rusted_pin', 'prism_core'],
    mod: { flat: { power: 70, health: 250, haste: 10 } },
    effect: {
      id: 'wormwood_vial',
      values: { ...WOUND },
      afterDamageDealt(world, unit, { cause, target, type }, _dealt, { def: { values } }) {
        if (target.def.kind !== 'champion' || cause !== 'ability' || type !== 'magic') return;
        applyStatus(world, target, 'wound', values.seconds, unit, values.strength);
      },
    },
  },
];
