import type { EffectDef } from '../../../sim/core/effects.ts';
import { setMod } from '../../../sim/core/unit.ts';
import { MAX_LEVEL } from '../../../sim/systems/levels.ts';

/** Standing still extends her attack range. At level 16 (Apex) also her Pierce. */
export const vigil: EffectDef = {
  id: 'juno.vigil',
  values: { fullAfter: 1.5, range: 2.6, apexPierce: 18 },
  onTick(_world, unit, { def: { values } }) {
    const share = Math.min(1, unit.stillTime / values.fullAfter);
    if (share === unit.memory.gauge && unit.level === unit.memory.vigilLevel) return;
    unit.memory.gauge = share;
    unit.memory.vigilLevel = unit.level;
    const pierce = unit.level >= MAX_LEVEL ? values.apexPierce * share : 0;
    setMod(unit, 'vigil', { flat: { range: values.range * share, pierce } });
  },
};
