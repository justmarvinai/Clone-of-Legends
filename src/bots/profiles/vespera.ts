import { presetOf } from '../../content/champions/presets.ts';
import { sentenceOf } from '../../content/champions/vespera/annotated.ts';
import { atRank } from '../../sim/core/defs.ts';
import { readMark } from '../../sim/core/marks.ts';
import { abilityIn, type Unit } from '../../sim/core/unit.ts';
import { hasStatus } from '../../sim/systems/status.ts';
import type { Profile } from './profile.ts';

const flight = (gap: number) => 0.2 + gap / 30;
/** Wind-up of the dot, and the time until it lands. */
const LANDING = 0.85;

const held = (unit: Unit) => hasStatus(unit, 'stun') || hasStatus(unit, 'root');

export const vesperaProfile: Profile = {
  ...presetOf('vespera'),
  kind: 'mage',
  spacing: 8.2,
  reach: 10,
  skills: ['Q', 'W', 'E'],
  weight: { Q: 1.1 },
  hold: { W: 0.6 },
  punch(unit, slot, rank) {
    if (slot !== 'R') return undefined;
    const share = atRank(abilityIn(unit, 'R')!.def.values.strength, rank);
    let sum = 0;
    for (const word of ['Q', 'W', 'E'] as const) {
      const { def } = abilityIn(unit, word)!;
      const at = Math.max(1, Math.min(4, Math.round((unit.level - rank) / 3)));
      sum += atRank(def.values.damage, at) + atRank(def.values.power, at) * unit.stats.power;
    }
    return sum * share * 0.75;
  },
  fight({ unit, foe, gap, foes, finesse, ready, cast, ahead, dirX, dirY }) {
    const health = foe.health / foe.stats.health;
    const inked = readMark(foe.marks, 'ink');
    // Everything once more, when all three words are written and somebody stands still or is nearly down.
    const written = sentenceOf(unit).length;
    if (gap < 9 && ready('R') && written >= (finesse > 0 ? 3 : 1)) {
      if (held(foe) || health < 0.5 || foes.length > 1) {
        const { x, y } = held(foe) ? foe : ahead(0.45 + LANDING * 0.6);
        if (cast('R', x, y)) return true;
      }
    }
    if (gap < 10 && ready('W') && !held(foe)) {
      const { x, y } = ahead(LANDING);
      if (cast('W', x, y)) return true;
    }
    if (gap < 10.4 && ready('Q')) {
      const { x, y } = held(foe) ? foe : ahead(flight(gap));
      if (cast('Q', x, y)) return true;
    }
    // Through somebody only for the third stroke or the end. Otherwise the dash stays for the way out.
    if (gap < 5 && ready('E') && (finesse === 0 || inked === 2 || health < 0.25)) {
      return cast('E', foe.x, foe.y);
    }
    return gap < 3.5 && ready('E') && cast('E', unit.x - dirX * 5, unit.y - dirY * 5);
  },
  poke({ unit, foe, gap, finesse, ready, cast, ahead }) {
    if (unit.mana < unit.stats.mana * 0.4) return false;
    if (gap < 10.4 && ready('Q')) {
      const { x, y } = held(foe) ? foe : ahead(flight(gap));
      if (cast('Q', x, y)) return true;
    }
    if (finesse === 0 || unit.mana < unit.stats.mana * 0.6 || gap > 9.8 || !ready('W')) return false;
    const { x, y } = ahead(LANDING);
    return cast('W', x, y);
  },
  flee({ unit, foe, gap, ready, cast, dirX, dirY }) {
    if (gap < 7 && ready('E') && cast('E', unit.x - dirX * 5, unit.y - dirY * 5)) return true;
    // Where the hunter will be when it lands: between the two.
    if (gap < 8 && ready('W') && cast('W', foe.x - dirX * 2.6, foe.y - dirY * 2.6)) return true;
    return gap < 9 && ready('Q') && cast('Q', foe.x, foe.y);
  },
  clear({ unit, foe, gap, ready, cast }) {
    if (unit.mana < unit.stats.mana * 0.45 || gap > 9.5) return false;
    if (ready('Q') && cast('Q', foe.x, foe.y)) return true;
    return unit.mana > unit.stats.mana * 0.65 && ready('W') && cast('W', foe.x, foe.y);
  },
  evade: ({ unit, ready, cast }, x, y) => ready('E') && cast('E', unit.x + x * 5, unit.y + y * 5),
};
