/** Minor Oaths: two per match. */
import { DT } from '../../sim/core/constants.ts';
import type { OathDef } from '../../sim/core/items.ts';
import { setMod } from '../../sim/core/unit.ts';
import { heal } from '../../sim/systems/damage.ts';
import { isOwnLight } from '../../sim/systems/daylight.ts';
import { giveGold } from '../../sim/systems/economy.ts';

/** The Talisman keys. */
const isTalisman = (slot: string) => slot === 'D' || slot === 'F';

export const minorOaths: readonly OathDef[] = [
  {
    id: 'hearthbread',
    rank: 'minor',
    effect: {
      id: 'hearthbread',
      values: { calm: 6, share: 0.006 },
      onTick(world, unit, { def: { values } }) {
        if (world.time - unit.lastDamagedAt < values.calm) return;
        const missing = unit.stats.health - unit.health;
        unit.health = Math.min(unit.stats.health, unit.health + missing * values.share * DT + DT);
      },
    },
  },
  {
    id: 'second_helping',
    rank: 'minor',
    effect: {
      id: 'second_helping',
      values: { share: 0.12 },
      onTakedown(world, unit, _victim, { def: { values } }) {
        heal(world, unit, (unit.stats.health - unit.health) * values.share, unit);
        unit.mana += (unit.stats.mana - unit.mana) * values.share;
      },
    },
  },
  {
    id: 'coin_purse',
    rank: 'minor',
    effect: {
      id: 'coin_purse',
      values: { every: 5, gold: 12 },
      onKill(world, unit, victim, { state, def: { values } }) {
        if (victim.def.kind !== 'minion' && victim.def.kind !== 'monster') return;
        state.count = (state.count ?? 0) + 1;
        if (state.count < values.every) return;
        state.count = 0;
        giveGold(world, unit, values.gold, victim);
      },
    },
  },
  {
    id: 'stonebreaker',
    rank: 'minor',
    effect: {
      id: 'stonebreaker',
      values: { bonus: 0.12 },
      beforeDamageDealt(_world, _unit, info, { def: { values } }) {
        if (info.target.def.kind === 'structure') info.amount *= 1 + values.bonus;
      },
    },
  },
  {
    // The Lantern itself reads this one, see `common/lantern.ts`.
    id: 'night_watch',
    rank: 'minor',
    effect: {
      id: 'night_watch',
      values: { gold: 15 },
      onKill(world, unit, victim, { def: { values } }) {
        if (victim.def.kind === 'ward' && !victim.def.detects) giveGold(world, unit, values.gold, victim);
      },
    },
  },
  {
    id: 'unbowed',
    rank: 'minor',
    effect: {
      id: 'unbowed',
      values: { below: 0.4, extra: 0.1 },
      mod: { flat: { tenacity: 0.12 } },
      onTick(world, unit, { state, def: { values } }) {
        if (world.tick % 10 !== 0) return;
        const low = unit.health < unit.stats.health * values.below ? 1 : 0;
        if (low === (state.low ?? 0)) return;
        state.low = low;
        setMod(unit, 'unbowed.low', low ? { flat: { tenacity: values.extra } } : null);
      },
    },
  },
  {
    id: 'slow_bloom',
    rank: 'minor',
    effect: {
      id: 'slow_bloom',
      values: { level: 8, haste: 12 },
      onTick(world, unit, { state, def: { values } }) {
        if (state.open || world.tick % 30 !== 0 || unit.level < values.level) return;
        state.open = 1;
        setMod(unit, 'slow_bloom.open', { flat: { haste: values.haste } });
      },
    },
  },
  {
    id: 'deep_well',
    rank: 'minor',
    effect: {
      id: 'deep_well',
      values: { each: 20, most: 300, pause: 4 },
      mod: { percent: { manaRegen: 0.15 } },
      afterDamageDealt(world, unit, { cause, target }, _dealt, { state, def: { values } }) {
        const filled = state.filled ?? 0;
        if (cause !== 'ability' || target.def.kind !== 'champion' || filled >= values.most) return;
        if (world.time - (state.at ?? -1e9) < values.pause || unit.stats.mana === 0) return;
        state.at = world.time;
        state.filled = filled + values.each;
        setMod(unit, 'deep_well.water', { flat: { mana: state.filled } });
      },
    },
  },
  {
    id: 'fleet_foot',
    rank: 'minor',
    effect: {
      id: 'fleet_foot',
      values: { home: 0.02 },
      mod: { percent: { moveSpeed: 0.03 } },
      onTick(world, unit, { state, def: { values } }) {
        if ((world.tick + unit.id) % 20 !== 0) return;
        const home = isOwnLight(world, unit) ? 1 : 0;
        if (home === (state.home ?? 0)) return;
        state.home = home;
        setMod(unit, 'fleet_foot.home', home ? { percent: { moveSpeed: values.home } } : null);
      },
    },
  },
  {
    id: 'thick_skin',
    rank: 'minor',
    effect: {
      id: 'thick_skin',
      values: { block: 4, perLevel: 0.6, least: 0.5 },
      beforeDamageTaken(_world, unit, info, { def: { values } }) {
        if (info.cause !== 'attack' || info.source.def.kind !== 'champion') return;
        const less = info.amount - values.block - values.perLevel * (unit.level - 1);
        info.amount = Math.max(info.amount * values.least, less);
      },
    },
  },
  {
    id: 'last_word',
    rank: 'minor',
    effect: {
      id: 'last_word',
      values: { below: 0.35, bonus: 0.07 },
      beforeDamageDealt(_world, _unit, info, { def: { values } }) {
        const { target } = info;
        if (target.def.kind === 'champion' && target.health < target.stats.health * values.below) {
          info.amount *= 1 + values.bonus;
        }
      },
    },
  },
  {
    id: 'tinker',
    rank: 'minor',
    effect: {
      id: 'tinker',
      values: { shorter: 0.15 },
      onCast(world, _unit, ability, { def: { values } }) {
        if (!isTalisman(ability.slot)) return;
        const left = ability.readyAt - world.time;
        ability.readyAt -= left * values.shorter;
        ability.duration *= 1 - values.shorter;
      },
    },
  },
];
