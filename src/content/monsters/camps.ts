/** The inhabitants of the camps between the lanes. */
import { type AttackDef, emptyStats, type Stats, type UnitDef, type Worth } from '../../sim/core/defs.ts';
import type { EffectDef } from '../../sim/core/effects.ts';
import { applyStatus } from '../../sim/systems/status.ts';
import { campThink, nature } from './nature.ts';

interface Beast {
  id: string;
  look?: string;
  radius: number;
  height: number;
  base: Partial<Stats>;
  growth: Partial<Stats>;
  worth: Worth;
  attack: AttackDef;
  passive?: EffectDef;
}

const claw: AttackDef = { windup: 0.4, projectileSpeed: 0, visual: 'monster.claw' };

/** Rimecrawlers freeze the feet of whoever they bite. */
const rime: EffectDef = {
  ...nature,
  id: 'monster.rime',
  values: { slow: 0.18, seconds: 1.2 },
  onAttackHit(world, unit, target, { def: { values } }) {
    applyStatus(world, target, 'slow', values.seconds, unit, values.slow);
  },
};

const beast = ({ base, passive = nature, ...rest }: Beast): UnitDef => ({
  kind: 'monster',
  base: { ...emptyStats(), moveSpeed: 4.6, attackSpeed: 0.65, range: 0.6, armor: 12, resist: 12, ...base },
  abilities: {},
  passive,
  think: campThink,
  ...rest,
});

const crawler = (id: string): UnitDef =>
  beast({
    id,
    look: 'rimecrawler',
    radius: 0.95,
    height: 1.4,
    base: { health: 780, attack: 30, armor: 20 },
    growth: { health: 92, attack: 4 },
    worth: { gold: 42, xp: 55, goldGrowth: 1.2, xpGrowth: 4 },
    attack: claw,
    passive: rime,
  });

export const campMonsters: readonly UnitDef[] = [
  beast({
    id: 'thornmane',
    radius: 1.35,
    height: 2.5,
    base: { health: 1450, attack: 58, attackSpeed: 0.6, range: 0.8 },
    growth: { health: 165, attack: 7 },
    worth: { gold: 95, xp: 115, goldGrowth: 2, xpGrowth: 8 },
    attack: claw,
  }),
  beast({
    id: 'stillhorn',
    radius: 1.35,
    height: 3.4,
    base: { health: 1450, attack: 56, attackSpeed: 0.6, range: 0.8 },
    growth: { health: 165, attack: 7 },
    worth: { gold: 95, xp: 115, goldGrowth: 2, xpGrowth: 8 },
    attack: claw,
  }),
  beast({
    id: 'mosshorn',
    radius: 1.5,
    height: 2.3,
    base: { health: 1500, attack: 60, attackSpeed: 0.5, moveSpeed: 4.2, armor: 25, resist: 5 },
    growth: { health: 180, attack: 7 },
    worth: { gold: 85, xp: 105, goldGrowth: 2, xpGrowth: 7 },
    attack: claw,
  }),
  beast({
    id: 'shardling',
    radius: 0.55,
    height: 1,
    base: { health: 300, attack: 11, attackSpeed: 0.8, armor: 5 },
    growth: { health: 36, attack: 1.7 },
    worth: { gold: 16, xp: 22, goldGrowth: 0.5, xpGrowth: 1.5 },
    attack: claw,
  }),
  beast({
    id: 'lamp_moth',
    radius: 0.6,
    height: 1.9,
    base: { health: 460, attack: 20, attackSpeed: 0.7, range: 4.4, armor: 0, resist: 20 },
    growth: { health: 56, attack: 3 },
    worth: { gold: 27, xp: 36, goldGrowth: 0.8, xpGrowth: 2.5 },
    attack: { windup: 0.4, projectileSpeed: 12, visual: 'monster.dust' },
  }),
  crawler('rimecrawler'),
  crawler('rimecrawler.guard'),
];
