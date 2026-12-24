import type { DamageInfo } from '../systems/damage.ts';
import type { Projectile } from '../systems/projectiles.ts';
import type { StatusKind } from '../systems/status.ts';
import type { StatMod, StatName } from './defs.ts';
import { type AbilityState, setMod, type Unit } from './unit.ts';
import type { World } from './world.ts';

/** A status on its way to a unit. Hooks may shorten or weaken it. */
export interface Control {
  kind: StatusKind;
  duration: number;
  strength: number;
}

/**
 * Something that changes the rules for one unit: a passive, an item, an Oath, a buff, a Sigil.
 * It lives on the unit and is told about everything that happens to it. All hooks are optional.
 */
export interface EffectDef {
  id: string;
  values: Readonly<Record<string, number>>;
  /** Stats while it lasts, times the number of stacks. */
  mod?: StatMod;
  maxStacks?: number;
  /** Shown above the ability bar of the player. */
  badge?: 'good' | 'bad';
  onStart?: (world: World, unit: Unit, effect: Effect) => void;
  /** Also runs when the unit dies while the effect is temporary. */
  onEnd?: (world: World, unit: Unit, effect: Effect) => void;
  onTick?: (world: World, unit: Unit, effect: Effect) => void;
  beforeDamageDealt?: (world: World, unit: Unit, info: DamageInfo, effect: Effect) => void;
  beforeDamageTaken?: (world: World, unit: Unit, info: DamageInfo, effect: Effect) => void;
  /** `dealt` is what got through to health and shields. */
  afterDamageDealt?: (world: World, unit: Unit, info: DamageInfo, dealt: number, effect: Effect) => void;
  afterDamageTaken?: (world: World, unit: Unit, info: DamageInfo, dealt: number, effect: Effect) => void;
  /** An own attack leaves the weapon. Returns true when the effect sends it on its way itself. */
  onAttackLaunch?: (world: World, unit: Unit, target: Unit, crit: boolean, effect: Effect) => boolean;
  /** A shot is about to strike the unit. Returns true when something catches it. */
  onShot?: (world: World, unit: Unit, shot: Projectile, effect: Effect) => boolean;
  /** An own attack arrives, before its damage. */
  onAttackHit?: (world: World, unit: Unit, target: Unit, effect: Effect) => void;
  /** An own ability, Talisman or item takes effect. */
  onCast?: (world: World, unit: Unit, ability: AbilityState, effect: Effect) => void;
  /** Last hit on anything. */
  onKill?: (world: World, unit: Unit, victim: Unit, effect: Effect) => void;
  /** An ally close by got the last hit on a minion. */
  onAllyKill?: (world: World, unit: Unit, ally: Unit, victim: Unit, effect: Effect) => void;
  /** The unit cleared a camp that lives at this place. */
  onCamp?: (world: World, unit: Unit, x: number, y: number, effect: Effect) => void;
  /** Kill or assist on a champion. */
  onTakedown?: (world: World, unit: Unit, victim: Unit, effect: Effect) => void;
  onControl?: (world: World, unit: Unit, target: Unit, control: Control, effect: Effect) => void;
  onControlled?: (world: World, unit: Unit, source: Unit, control: Control, effect: Effect) => void;
  /** The unit healed or shielded somebody, maybe itself. */
  onHelp?: (world: World, unit: Unit, target: Unit, amount: number, effect: Effect) => void;
  /** The unit was healed. `over` is what was too much. */
  onHealed?: (world: World, unit: Unit, amount: number, over: number, effect: Effect) => void;
}

export interface Effect {
  key: string;
  def: EffectDef;
  source: number;
  since: number;
  until: number;
  stacks: number;
  /** Numbers the hooks want to remember. */
  state: Record<string, number>;
}

export interface EffectOptions {
  /** Seconds. Without it the effect stays, even through death. */
  duration?: number;
  source?: Unit;
  stacks?: number;
  /** Tells several copies of the same effect apart. */
  key?: string;
}

/** Starts an effect or refreshes it. A refresh adds stacks up to the limit and never shortens it. */
export function addEffect(world: World, unit: Unit, def: EffectDef, options: EffectOptions = {}): Effect {
  const { duration, source = unit, stacks = 1, key = def.id } = options;
  const until = duration === undefined ? Infinity : world.time + duration;
  let effect = findEffect(unit, key);
  if (effect) {
    effect.until = Math.max(effect.until, until);
    effect.source = source.id;
    const wanted = Math.min(def.maxStacks ?? 1, effect.stacks + stacks);
    if (wanted !== effect.stacks) setStacks(unit, effect, wanted);
    return effect;
  }
  effect = { key, def, source: source.id, since: world.time, until, stacks, state: {} };
  unit.effects.push(effect);
  applyMod(unit, effect);
  def.onStart?.(world, unit, effect);
  return effect;
}

export function findEffect(unit: Unit, key: string): Effect | undefined {
  for (const effect of unit.effects) if (effect.key === key) return effect;
  return undefined;
}

export function removeEffect(world: World, unit: Unit, key: string): void {
  const index = unit.effects.findIndex((effect) => effect.key === key);
  if (index < 0) return;
  const [effect] = unit.effects.splice(index, 1);
  setMod(unit, effect.key, null);
  effect.def.onEnd?.(world, unit, effect);
}

export function setStacks(unit: Unit, effect: Effect, stacks: number): void {
  effect.stacks = stacks;
  applyMod(unit, effect);
}

function applyMod(unit: Unit, { key, def, stacks }: Effect): void {
  if (def.mod) setMod(unit, key, stacks === 1 ? def.mod : scaled(def.mod, stacks));
}

function scaled({ flat, percent, total }: StatMod, factor: number): StatMod {
  const times = (part: StatMod['flat']) => {
    if (!part) return undefined;
    const out: StatMod['flat'] = {};
    for (const name of Object.keys(part) as StatName[]) out[name] = part[name]! * factor;
    return out;
  };
  return { flat: times(flat), percent: times(percent), total: times(total) };
}

/** Ends what has run out and lets the rest act. */
export function updateEffects(world: World, unit: Unit): void {
  const { effects } = unit;
  for (let i = effects.length - 1; i >= 0; i--) {
    const effect = effects[i];
    if (!effect) continue;
    if (effect.until <= world.time) removeEffect(world, unit, effect.key);
    else effect.def.onTick?.(world, unit, effect);
  }
}

/** Temporary effects end with the life of the unit. Items, Oaths and passives stay. */
export function endTemporaryEffects(world: World, unit: Unit): void {
  for (const { key, until } of unit.effects.slice()) if (until !== Infinity) removeEffect(world, unit, key);
}
