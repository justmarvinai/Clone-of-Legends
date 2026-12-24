/** The puppets that march down the lanes. */
import { type AttackDef, emptyStats, type Stats, type UnitDef, type Worth } from '../../sim/core/defs.ts';
import { march } from './march.ts';

interface Kind {
  base: Partial<Stats>;
  growth: Partial<Stats>;
  worth: Worth;
  /** Share of its health a tower shot takes. */
  towerShare: number;
  radius?: number;
  height: number;
}

const SHIELDHAND: Kind = {
  base: { health: 470, attack: 13, attackSpeed: 1.1, range: 0.5 },
  growth: { health: 24, attack: 1.3 },
  worth: { gold: 20, xp: 62, goldGrowth: 0.4, xpGrowth: 1.5 },
  towerShare: 0.45,
  height: 1.6,
};
const SLINGER: Kind = {
  base: { health: 300, attack: 22, attackSpeed: 0.7, range: 5.2 },
  growth: { health: 15, attack: 2.1 },
  worth: { gold: 16, xp: 32, goldGrowth: 0.4, xpGrowth: 1 },
  towerShare: 0.7,
  height: 1.7,
};
const RAM: Kind = {
  base: { health: 860, attack: 42, attackSpeed: 0.7, range: 4.6, armor: 20, resist: 20 },
  growth: { health: 60, attack: 3.4 },
  worth: { gold: 55, xp: 95, goldGrowth: 0.8, xpGrowth: 2 },
  towerShare: 0.14,
  radius: 0.85,
  height: 2,
};
const ZEALOT: Kind = {
  base: { health: 1250, attack: 62, attackSpeed: 0.8, range: 0.8, armor: 40, resist: 20, moveSpeed: 4.2 },
  growth: { health: 85, attack: 6 },
  worth: { gold: 45, xp: 95, goldGrowth: 0.5, xpGrowth: 2 },
  towerShare: 0.09,
  radius: 0.9,
  height: 2.7,
};

function minion(name: string, side: string, kind: Kind, attack: AttackDef): UnitDef {
  return {
    id: `${name}.${side}`,
    look: `${name}_${side}`,
    kind: 'minion',
    radius: kind.radius ?? 0.48,
    height: kind.height,
    base: { ...emptyStats(), moveSpeed: 4.1, ...kind.base },
    growth: kind.growth,
    worth: kind.worth,
    towerShare: kind.towerShare,
    attack,
    abilities: {},
    think: march,
  };
}

const mallet: AttackDef = { windup: 0.4, projectileSpeed: 0, visual: 'minion.mallet' };

export const minions: readonly UnitDef[] = ['dawn', 'dusk'].flatMap((side) => [
  minion('shieldhand', side, SHIELDHAND, mallet),
  minion('slinger', side, SLINGER, { windup: 0.42, projectileSpeed: 14, visual: `minion.seed.${side}` }),
  minion('ram', side, RAM, { windup: 0.45, projectileSpeed: 15, visual: `minion.stone.${side}` }),
  minion('zealot', side, ZEALOT, { windup: 0.42, projectileSpeed: 0, visual: 'minion.mallet' }),
]);
