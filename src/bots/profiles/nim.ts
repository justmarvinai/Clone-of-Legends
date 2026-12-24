import { FACE, faceOf } from '../../content/champions/nim/coin.ts';
import { presetOf } from '../../content/champions/presets.ts';
import { atRank } from '../../sim/core/defs.ts';
import { abilityIn, type Unit } from '../../sim/core/unit.ts';
import { hasStatus } from '../../sim/systems/status.ts';
import type { Moment, Profile } from './profile.ts';

const flight = (gap: number) => 0.2 + gap / 23;
/** Wind-up of Call It, and the time the coin spends in the air. */
const LANDING = 1.1;

const held = (unit: Unit) => hasStatus(unit, 'stun') || hasStatus(unit, 'root');

/** The coin at somebody. On tails a little short of the full way is fine, too: it comes back. */
function toss({ foe, gap, ready, cast, ahead }: Moment): boolean {
  if (gap > 9.6 || !ready('Q')) return false;
  const { x, y } = held(foe) ? foe : ahead(flight(gap));
  return cast('Q', x, y);
}

function call({ foe, gap, ready, cast, ahead }: Moment): boolean {
  if (gap > 9.6 || !ready('W') || held(foe)) return false;
  const { x, y } = ahead(LANDING);
  return cast('W', x, y);
}

export const nimProfile: Profile = {
  ...presetOf('nim'),
  kind: 'mage',
  spacing: 7.8,
  reach: 9.6,
  skills: ['Q', 'W', 'E'],
  weight: { Q: 1.25, E: 0.4 },
  hold: { W: 0.5, R: 0.4 },
  punch(unit, slot, rank) {
    if (slot !== 'R') return undefined;
    // Once more everything, with the other face on top.
    let sum = 0;
    for (const trick of ['Q', 'W'] as const) {
      const { def } = abilityIn(unit, trick)!;
      const at = Math.max(1, Math.min(4, Math.round((unit.level - rank) / 3)));
      sum += atRank(def.values.damage, at) + atRank(def.values.power, at) * unit.stats.power;
    }
    return sum * 1.2;
  },
  fight(moment) {
    const { unit, foe, gap, foes, chances, finesse, ready, cast, dirX, dirY } = moment;
    const face = faceOf(unit);
    const spent = !ready('Q') || !ready('W');
    if (gap < 8.5 && ready('R') && spent && chances > 0.35) {
      if (foes.length > 1 || foe.health > foe.stats.health * 0.3) {
        if (cast('R', unit.x, unit.y)) return true;
      }
    }
    // Somebody comes too close: away, with a double in their face or without a trace.
    if (gap < 3.6 && ready('E') && cast('E', unit.x - dirX * 4, unit.y - dirY * 4)) return true;
    if (finesse === 0) return call(moment) || toss(moment);
    // Heads is worth more on the stun. With tails first the toss, which turns the coin.
    if (face !== FACE.tails && call(moment)) return true;
    if (toss(moment)) return true;
    return call(moment);
  },
  poke(moment) {
    const { unit, finesse } = moment;
    if (unit.mana < unit.stats.mana * 0.42) return false;
    if (toss(moment)) return true;
    if (finesse === 0 || unit.mana < unit.stats.mana * 0.65 || faceOf(unit) === FACE.tails) return false;
    return call(moment);
  },
  flee(moment) {
    const { unit, foe, gap, ready, cast, dirX, dirY } = moment;
    if (gap < 7.5 && ready('E') && cast('E', unit.x - dirX * 4, unit.y - dirY * 4)) return true;
    // Heads right in the way of the hunter. Tails would only pull somebody closer who is behind.
    if (gap < 8 && ready('W') && cast('W', foe.x - dirX * 3.4, foe.y - dirY * 3.4)) return true;
    return toss(moment);
  },
  clear({ unit, foe, gap, ready, cast }) {
    if (unit.mana < unit.stats.mana * 0.45 || gap > 9) return false;
    if (ready('Q') && cast('Q', foe.x, foe.y)) return true;
    return unit.mana > unit.stats.mana * 0.7 && ready('W') && cast('W', foe.x, foe.y);
  },
  evade: ({ unit, ready, cast }, x, y) => ready('E') && cast('E', unit.x + x * 4, unit.y + y * 4),
};
