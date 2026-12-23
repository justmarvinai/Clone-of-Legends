import { addEffect } from '../core/effects.ts';
import type { Match } from '../core/match.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { monsterLevel, placeMonster } from './camps.ts';
import { creditFor, giveExperience, giveGold } from './economy.ts';

/** The winged thing that lands late in a match, and the time of darkness it leaves to the winner. */
export function updateEclipse(world: World, match: Match): void {
  const { eclipse, rules } = match;
  if (eclipse.unit) return;
  const { hollows } = world.map.match!;
  if (!eclipse.announced && world.time >= eclipse.nextAt - rules.eclipse.announce) {
    eclipse.announced = true;
    eclipse.hollow = match.siegeback.unit ? 1 - match.siegeback.hollow : world.rng.int(2);
    world.emit({ type: 'news', news: 'eclipseSoon', team: 2, ...hollows[eclipse.hollow] });
  }
  if (world.time < eclipse.nextAt) return;
  const { x, y } = hollows[eclipse.hollow];
  const facing = eclipse.hollow === 0 ? -Math.PI / 2 : Math.PI / 2;
  eclipse.unit = placeMonster(world, rules.eclipse.unit, x, y, facing, monsterLevel(world));
  world.emit({ type: 'news', news: 'eclipseUp', team: 2, x, y });
}

export function eclipseFell(world: World, match: Match, unit: Unit, killer: Unit): void {
  const { rules } = match;
  match.eclipse.unit = null;
  match.eclipse.announced = false;
  match.eclipse.nextAt = world.time + rules.eclipse.every;
  const hero = creditFor(world, rules, unit, killer);
  const team = hero?.team ?? killer.team;
  if (team === 2) return;
  match.teams[team].eclipseUntil = world.time + rules.eclipse.duration;
  for (const other of world.heroes) {
    if (other.team !== team) continue;
    giveGold(world, other, rules.eclipse.gold, unit);
    giveExperience(world, rules, other, rules.eclipse.xp);
    // The fallen do not carry it.
    if (other.alive)
      addEffect(world, other, world.effect('buff.eclipse'), { duration: rules.eclipse.duration });
  }
  world.emit({ type: 'news', news: 'eclipseDown', team, x: unit.x, y: unit.y });
}
