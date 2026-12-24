import type { AbilityDef, UnitDef } from '../../sim/core/defs.ts';
import { emptyStats } from '../../sim/core/defs.ts';
import { findEffect } from '../../sim/core/effects.ts';

/** Puts a Lantern into the ground. It sees for its team and hides after a moment. */
export const lantern: AbilityDef = {
  id: 'common.lantern',
  targeting: { shape: 'circle', range: 'range', radius: 'marker' },
  maxRank: 1,
  cooldown: [0.5],
  mana: [0],
  windup: 0,
  values: { range: [6.5], marker: [0.5], nightDuration: [40], nightSight: [2] },
  whyNot(_world, unit) {
    return (unit.hero?.lanterns.charges ?? 0) > 0 ? null : 'empty';
  },
  onRelease({ world, caster, x, y, value }) {
    const { hero } = caster;
    const rules = world.map.match?.rules.lantern;
    if (!hero || !rules || caster.team === 2) return;
    hero.lanterns.charges--;
    hero.lanternsPlaced++;
    const own = world.units.filter(
      ({ alive, owner, def }) => alive && owner === caster.id && def.id.startsWith('lantern.'),
    );
    if (own.length >= rules.limit) world.dismiss(own[0]);
    const spot = { x, y };
    world.grid.nearestWalkable(x, y, 0.3, spot);
    const placed = world.spawn({
      def: caster.team === 0 ? 'lantern.dawn' : 'lantern.dusk',
      team: caster.team,
      ...spot,
    });
    placed.owner = caster.id;
    placed.expiresAt = world.time + rules.duration;
    if (findEffect(caster, 'oath.night_watch')) {
      placed.expiresAt += value('nightDuration');
      placed.stats.sight += value('nightSight');
    }
  },
};

const post = (id: string, look: string, extra: Partial<UnitDef>): UnitDef => ({
  id,
  look,
  kind: 'ward',
  radius: 0.4,
  height: 1.5,
  base: { ...emptyStats(), health: 3 },
  growth: {},
  attack: null,
  abilities: {},
  anchored: true,
  brittle: true,
  ...extra,
});

export const lanternUnits: readonly UnitDef[] = [
  post('lantern.dawn', 'lantern_dawn', { hidden: true }),
  post('lantern.dusk', 'lantern_dusk', { hidden: true }),
  post('snuffer.dawn', 'snuffer', { detects: 6.5, sight: 5, height: 1 }),
  post('snuffer.dusk', 'snuffer', { detects: 6.5, sight: 5, height: 1 }),
];
