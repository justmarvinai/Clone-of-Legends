import type { EffectDef } from '../../../sim/core/effects.ts';
import { setMod, type Unit } from '../../../sim/core/unit.ts';
import { MAX_LEVEL } from '../../../sim/systems/levels.ts';

const values = {
  most: 8,
  speed: 0.045,
  /** Seconds without an attack until the pressure drops. */
  pause: 2.5,
  /** Apex: seconds between two steps on the way down. */
  apexStep: 0.8,
};
export const MOST_STEAM = values.most;

export const steamOf = (unit: Unit): number => unit.memory.steam ?? 0;

export function setSteam(unit: Unit, steam: number, now: number): void {
  const { memory } = unit;
  memory.steam = Math.max(0, Math.min(values.most, steam));
  memory.steamAt = now;
  memory.gauge = memory.steam / values.most;
  setMod(unit, 'steam', memory.steam > 0 ? { percent: { attackSpeed: values.speed * memory.steam } } : null);
}

/** Every attack without a break raises the pressure in the boiler, and with it the attack speed. */
export const fullSteam: EffectDef = {
  id: 'okko.full_steam',
  values,
  onAttackHit(world, unit) {
    setSteam(unit, steamOf(unit) + 1, world.time);
  },
  onTick(world, unit) {
    const steam = steamOf(unit);
    if (steam === 0) {
      // A fall takes the numbers away, but not what they did.
      if (unit.mods.has('steam')) setMod(unit, 'steam', null);
      return;
    }
    const idle = world.time - unit.memory.steamAt;
    if (idle < values.pause || unit.attackHitsAt > 0) return;
    if (unit.level < MAX_LEVEL) setSteam(unit, 0, world.time);
    else setSteam(unit, steam - 1, world.time - values.pause + values.apexStep);
  },
};
