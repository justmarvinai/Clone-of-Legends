import { burst } from '../../../sim/abilities/blocks.ts';
import { addEffect, type EffectDef, findEffect, setStacks } from '../../../sim/core/effects.ts';
import { setMark } from '../../../sim/core/marks.ts';
import type { Unit } from '../../../sim/core/unit.ts';
import type { World } from '../../../sim/core/world.ts';
import { MAX_LEVEL } from '../../../sim/systems/levels.ts';
import type { Projectile } from '../../../sim/systems/projectiles.ts';

const values = {
  most: 3,
  /** Seconds until a broken sheep has put itself together again. */
  returns: 13,
  perLevel: 0.4,
};

const mostFor = (unit: Unit) => values.most + (unit.level >= MAX_LEVEL ? 1 : 0);

/** Sheep that stand around him right now. */
export const sheepOf = (unit: Unit): number => findEffect(unit, 'passive')?.state.home ?? 0;

/** Sends some of the sheep away. Returns how many went. */
export function sendAway(unit: Unit, count = Infinity): number {
  const state = findEffect(unit, 'passive')?.state;
  if (!state) return 0;
  const sent = Math.min(count, state.home ?? 0);
  state.home -= sent;
  state.away = (state.away ?? 0) + sent;
  setMark(unit, 'flock', state.home);
  return sent;
}

/** Those who were away are with him again. Broken ones stay broken for a while. */
export function comeHome(unit: Unit, sent: number, whole = sent): void {
  const state = findEffect(unit, 'passive')?.state;
  if (!state) return;
  state.away = Math.max(0, (state.away ?? 0) - sent);
  state.home = Math.min(mostFor(unit), (state.home ?? 0) + whole);
  setMark(unit, 'flock', state.home);
}

/** Only what other champions throw. Minions and towers would wear the flock down in no time. */
const isWorthIt = ({ source }: Projectile) => source.def.kind === 'champion' && !source.def.decoy;

function shatter(world: World, unit: Unit, shot: Projectile): void {
  const { x, y } = unit;
  burst(world, unit, 'bastian.shatter', 1.1, { x, y, dirX: -shot.dirX, dirY: -shot.dirY });
}

/** Stone sheep trot along with him and throw themselves into every shot that is meant for him. */
export const flock: EffectDef = {
  id: 'bastian.flock',
  values,
  onStart(_world, unit, { state }) {
    state.home = values.most;
    setMark(unit, 'flock', state.home);
  },
  onShot(world, unit, shot, { state }) {
    if (!isWorthIt(shot) || !(state.home > 0)) return false;
    state.home--;
    setMark(unit, 'flock', state.home);
    shatter(world, unit, shot);
    return true;
  },
  onTick(world, unit, { state }) {
    const missing = mostFor(unit) - state.home - (state.away ?? 0);
    if (missing <= 0) {
      state.next = 0;
      unit.memory.gauge = 1;
      return;
    }
    const seconds = values.returns - values.perLevel * (unit.level - 1);
    if (!state.next) state.next = world.time + seconds;
    unit.memory.gauge = Math.max(0, 1 - (state.next - world.time) / seconds);
    if (world.time < state.next) return;
    state.next = 0;
    state.home++;
    setMark(unit, 'flock', state.home);
    burst(world, unit, 'bastian.reform', 1);
  },
};

/** Sheep that stand around a friend. Each of them catches one shot. */
export const fold: EffectDef = {
  id: 'bastian.fold',
  badge: 'good',
  values: {},
  maxStacks: 4,
  onStart: (_world, unit, { stacks }) => setMark(unit, 'flock', stacks),
  onShot(world, unit, shot, effect) {
    if (!isWorthIt(shot) || effect.stacks <= 0) return false;
    setStacks(unit, effect, effect.stacks - 1);
    setMark(unit, 'flock', effect.stacks);
    shatter(world, unit, shot);
    return true;
  },
  onEnd(world, unit, { source, stacks, state }) {
    setMark(unit, 'flock', 0);
    const shepherd = world.unit(source);
    if (shepherd) comeHome(shepherd, state.sent, stacks);
  },
};

/** Puts sheep around a friend for a while. */
export function surround(world: World, unit: Unit, friend: Unit, seconds: number): number {
  const sent = sendAway(unit);
  if (sent === 0) return 0;
  const { state } = addEffect(world, friend, fold, { duration: seconds, stacks: sent, source: unit });
  state.sent = (state.sent ?? 0) + sent;
  return sent;
}
