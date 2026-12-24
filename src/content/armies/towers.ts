import { emptyStats, type Stats, type UnitDef } from '../../sim/core/defs.ts';
import type { EffectDef } from '../../sim/core/effects.ts';
import { hypot } from '../../sim/core/math.ts';
import { setMod, type Unit } from '../../sim/core/unit.ts';
import type { World } from '../../sim/core/world.ts';
import { inAttackRange } from '../../sim/systems/combat.ts';
import { canSee } from '../../sim/systems/vision.ts';

/** A champion who hurts an allied champion this recently draws the fire of the tower. */
const OUTRAGE = 1.5;

function guard(world: World, unit: Unit): void {
  if (unit.def.undying && world.time - unit.lastDamagedAt > 3) {
    unit.health = Math.min(unit.stats.health, unit.health + unit.stats.health * 0.01);
  }
  const offender = findOffender(world, unit);
  if (offender) {
    if (unit.target !== offender.id) world.issue(unit.id, { type: 'attack', target: offender.id });
    return;
  }
  const current = unit.target ? world.unit(unit.target) : undefined;
  if (current?.alive && inAttackRange(unit, current)) return;
  let best: Unit | null = null;
  let bestScore = Infinity;
  for (const other of world.units) {
    if (!isTarget(world, unit, other)) continue;
    const gap = hypot(other.x - unit.x, other.y - unit.y);
    // Minions first, champions only when nobody else is there.
    const score = gap + (other.def.kind === 'champion' ? 100 : 0);
    if (score < bestScore) {
      best = other;
      bestScore = score;
    }
  }
  if (best) world.issue(unit.id, { type: 'attack', target: best.id });
  else if (unit.order !== 'hold') world.issue(unit.id, { type: 'hold' });
}

function isTarget(world: World, unit: Unit, other: Unit): boolean {
  return (
    other.alive &&
    other.team !== unit.team &&
    other.team !== 2 &&
    other.def.kind !== 'training' &&
    other.def.kind !== 'ward' &&
    inAttackRange(unit, other) &&
    canSee(world, unit.team, other)
  );
}

function findOffender(world: World, unit: Unit): Unit | null {
  for (const ally of world.units) {
    if (ally.team !== unit.team || ally.def.kind !== 'champion' || !ally.alive) continue;
    if (world.time - ally.lastDamagedAt > OUTRAGE || !inAttackRange(unit, ally, 1)) continue;
    const attacker = world.unit(ally.lastDamagedBy);
    if (attacker?.def.kind === 'champion' && isTarget(world, unit, attacker)) return attacker;
  }
  return null;
}

/** How much more damage walls take the longer the match lasts. */
export const wearOf = (time: number): number =>
  1 + Math.max(0, time / 60 - masonry.values.crumbleFrom) * masonry.values.crumblePerMinute;

/** How buildings take and deal damage. */
const masonry: EffectDef = {
  id: 'structure.masonry',
  values: {
    /** Without enemy minions this close only a share of the damage gets through. */
    escortRange: 11,
    unescorted: 0.34,
    /** Shots in a row on the same champion hurt this much more each, up to a limit. */
    ramp: 0.4,
    rampMax: 1.2,
    rampMemory: 4,
    /** Attack gained per minute, until the match has lasted this many minutes. */
    attackPerMinute: 9,
    attackMinutes: 24,
    /** From this minute on the walls crumble: more damage gets through with every minute, so no match lasts forever. */
    crumbleFrom: 18,
    crumblePerMinute: 0.34,
  },
  onTick(world, unit, { def: { values }, state }) {
    const minute = Math.min(values.attackMinutes, Math.floor(world.time / 60));
    if (!unit.def.attack || !world.match || minute === (state.minute ?? 0)) return;
    state.minute = minute;
    setMod(unit, 'age', { flat: { attack: values.attackPerMinute * minute } });
  },
  beforeDamageDealt(world, _unit, info, { def: { values }, state }) {
    const { target } = info;
    if (target.def.towerShare) {
      info.amount = target.stats.health * target.def.towerShare;
      info.type = 'true';
    } else if (target.def.kind === 'champion') {
      const again = state.target === target.id && world.time - state.at < values.rampMemory;
      state.shots = again ? state.shots + 1 : 0;
      state.target = target.id;
      state.at = world.time;
      info.amount *= 1 + Math.min(values.rampMax, state.shots * values.ramp);
    }
  },
  beforeDamageTaken(world, unit, info, { def: { values } }) {
    if (info.cause === 'ability') {
      info.amount = 0;
      return;
    }
    info.amount *= wearOf(world.time);
    const { source } = info;
    if (!world.match || source.def.kind === 'minion' || source.def.kind === 'monster') return;
    const escorted = world.units.some(
      (other) =>
        other.team === source.team &&
        other.alive &&
        (other.def.kind === 'minion' || other.def.kind === 'monster') &&
        hypot(other.x - unit.x, other.y - unit.y) <= values.escortRange + unit.def.radius,
    );
    if (!escorted) info.amount *= values.unescorted;
  },
};

interface Building {
  id: string;
  look: string;
  stats: Partial<Stats>;
  radius?: number;
  height?: number;
  attack?: boolean;
  respawn?: number;
  undying?: boolean;
}

function building(side: 'dawn' | 'dusk', plan: Building): UnitDef {
  const { id, look, stats, radius = 1.55, height = 8.4, attack = true, respawn, undying } = plan;
  return {
    id: `${id}.${side}`,
    look: `${look}_${side}`,
    kind: 'structure',
    radius,
    height,
    base: {
      ...emptyStats(),
      armor: 45,
      resist: 45,
      attack: attack ? 150 : 0,
      attackSpeed: 0.83,
      range: 8.6,
      ...stats,
    },
    growth: {},
    attack: attack ? { windup: 0.25, projectileSpeed: 20, visual: `tower.${side}` } : null,
    abilities: {},
    anchored: true,
    undying,
    respawn,
    detects: attack ? 9.5 : undefined,
    passive: masonry,
    think: attack ? guard : undefined,
  };
}

const PLANS: readonly Building[] = [
  // Lane section without a match: shoots, but never falls.
  { id: 'tower', look: 'tower', stats: { health: 3200, range: 7.5 }, undying: true },
  { id: 'tower.outer', look: 'tower', stats: { health: 3300 } },
  { id: 'tower.inner', look: 'tower', stats: { health: 3700, attack: 165 } },
  { id: 'tower.gate', look: 'tower', stats: { health: 3900, attack: 175 } },
  { id: 'tower.core', look: 'tower', stats: { health: 3000, attack: 165, healthRegen: 3 } },
  {
    id: 'beacon',
    look: 'beacon',
    stats: { health: 3000, healthRegen: 8, armor: 20, resist: 20 },
    radius: 1.4,
    height: 5,
    attack: false,
    respawn: 270,
  },
  {
    id: 'daywell',
    look: 'daywell',
    stats: { health: 8000, healthRegen: 12, armor: 20, resist: 20 },
    radius: 3.2,
    height: 8,
    attack: false,
  },
];

export const towers: readonly UnitDef[] = PLANS.flatMap((plan) => [
  building('dawn', plan),
  building('dusk', plan),
]);
