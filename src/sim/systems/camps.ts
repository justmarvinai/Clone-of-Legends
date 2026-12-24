import { addEffect } from '../core/effects.ts';
import type { CampState, Match } from '../core/match.ts';
import type { Unit } from '../core/unit.ts';
import type { World } from '../core/world.ts';
import { colossusFell } from './colossus.ts';
import { eclipseFell } from './eclipse.ts';
import { creditFor } from './economy.ts';
import { siegebackFell } from './siegeback.ts';
import { canSee } from './vision.ts';

const LOOK_EVERY = 15;

/** Monsters are as strong as the champions they expect. */
export function monsterLevel(world: World): number {
  let sum = 0;
  for (const unit of world.heroes) sum += unit.level;
  return world.heroes.length > 0 ? Math.round(sum / world.heroes.length) : 1;
}

/** Puts a monster somewhere and tells it where it lives. */
export function placeMonster(
  world: World,
  def: string,
  x: number,
  y: number,
  facing: number,
  level: number,
  team: 0 | 1 | 2 = 2,
): Unit {
  const unit = world.spawn({ def, team, x, y, facing });
  world.setLevel(unit, level);
  unit.health = unit.stats.health;
  unit.memory.homeX = x;
  unit.memory.homeY = y;
  return unit;
}

function fill(world: World, camp: CampState): void {
  const { spot } = camp;
  const def = world.match!.rules.camps[spot.camp];
  const cos = Math.cos(spot.facing);
  const sin = Math.sin(spot.facing);
  const level = monsterLevel(world);
  for (const place of def.units) {
    const x = spot.x + place.x * cos - place.y * sin;
    const y = spot.y + place.x * sin + place.y * cos;
    camp.units.push(placeMonster(world, place.def, x, y, spot.facing, level));
  }
}

export function updateCamps(world: World, match: Match): void {
  for (const camp of match.camps) {
    if (camp.units.length === 0 && world.time >= camp.respawnAt) fill(world, camp);
  }
  if (world.tick % LOOK_EVERY !== 0) return;
  for (const camp of match.camps) {
    for (const team of [0, 1] as const) {
      if (camp.units.some((unit) => canSee(world, team, unit))) camp.known[team] = true;
      else if (
        camp.units.length === 0 &&
        (!world.sight || world.sight.sees(team, camp.spot.x, camp.spot.y))
      ) {
        camp.known[team] = false;
      }
    }
  }
}

export function campOf(match: Match, unit: Unit): CampState | undefined {
  return match.camps.find(({ units }) => units.includes(unit));
}

export function monsterFell(world: World, match: Match, unit: Unit, killer: Unit): void {
  if (unit === match.colossus.unit) colossusFell(world, match, unit, killer);
  else if (unit === match.eclipse.unit) eclipseFell(world, match, unit, killer);
  else if (unit === match.siegeback.unit) siegebackFell(world, match, unit, killer);
  const camp = campOf(match, unit);
  if (!camp) return;
  camp.units.splice(camp.units.indexOf(unit), 1);
  if (camp.units.length > 0) return;
  const def = match.rules.camps[camp.spot.camp];
  camp.respawnAt = world.time + def.respawn;
  const hero = creditFor(world, match.rules, unit, killer);
  camp.clearedBy = hero?.team ?? -1;
  if (!hero?.hero || hero.team === 2) return;
  camp.known[hero.team] = false;
  hero.hero.camps++;
  world.emit({ type: 'camp', unit: hero.id, camp: camp.spot.camp });
  for (const effect of hero.effects.slice())
    effect.def.onCamp?.(world, hero, camp.spot.x, camp.spot.y, effect);
  if (def.buff) {
    addEffect(world, hero, world.effect(def.buff.effect), { duration: def.buff.duration, source: unit });
  }
}
