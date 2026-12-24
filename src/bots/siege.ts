/** Enemy buildings: where their towers reach, when it is fine to stand there, and what to tear down next. */
import { wearOf } from '../content/armies/towers.ts';
import { TIER } from '../sim/core/mapdef.ts';
import { hypot } from '../sim/core/math.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import type { Bot } from './bot.ts';
import { swings } from './estimate.ts';

export const TOWER_REACH = 8.6;
/** Friends this close to a tower take part in tearing it down. */
const CREW = 17;
/** Share of the damage that gets through without a wave, see `structure.masonry`. A guess is enough here. */
const WITHOUT_WAVE = 0.3;
/** Share of their health that a crew is ready to pay for a tower. */
const PRICE = 0.3;
/** From here on a lane ends in the base. */
const BASE = 26;

/** The enemy tower that covers a place, if there is one. */
export function towerOver(world: World, bot: Bot, x: number, y: number, extra = 0.6): Unit | null {
  for (const tower of world.match?.structures ?? []) {
    if (tower.team === bot.unit.team || !tower.alive || !tower.def.attack) continue;
    if (hypot(tower.x - x, tower.y - y) <= TOWER_REACH + tower.def.radius + extra) return tower;
  }
  return null;
}

/** Whether own minions keep a tower busy. */
export function isEscorted(world: World, bot: Bot, tower: Unit): boolean {
  if (tower.target === bot.unit.id) return false;
  let count = 0;
  for (const unit of world.units) {
    const { kind } = unit.def;
    if (!unit.alive || unit.team !== bot.unit.team || (kind !== 'minion' && kind !== 'monster')) continue;
    if (hypot(unit.x - tower.x, unit.y - tower.y) <= TOWER_REACH + tower.def.radius) count++;
  }
  return count >= 2;
}

/** Whether it is fine to stand below this tower: a wave takes the shots, or there are enough people to bear them. */
export function canStandAt(world: World, bot: Bot, tower: Unit): boolean {
  return isEscorted(world, bot, tower) || canStorm(world, bot, tower);
}

/** Seconds until a building falls. Old walls fall faster. */
const timeToFall = (world: World, { health, stats }: Unit, pace: number) =>
  (health * (1 + stats.armor / 100)) / Math.max(1, pace * wearOf(world.time));

/** A building of the enemy base that can be struck right now. Worth more than running after somebody. */
export function openPrize(world: World, bot: Bot): Unit | undefined {
  if (bot.skill.macro < 2 || bot.team.objective.kind !== 'push') return undefined;
  return world.match!.structures.find(
    (building) =>
      building.team !== bot.unit.team &&
      building.alive &&
      !building.guarded &&
      (building.spawn.tier ?? 0) >= TIER.beacon &&
      bot.distanceTo(building) < 14 &&
      (!building.def.attack || canStandAt(world, bot, building)),
  );
}

/**
 * Several healthy champions and nobody at home: then a tower falls without a wave, too. Whoever is shot at and has
 * had enough steps out, and the tower turns to the next one.
 */
function canStorm(world: World, bot: Bot, tower: Unit): boolean {
  const { unit, team, skill, fight } = bot;
  if (skill.macro === 0 || tower.guarded || bot.retreating) return false;
  if (bot.health < (tower.target === unit.id ? 0.55 : 0.4)) return false;
  let crew = 0;
  let health = 0;
  let pace = 0;
  for (const mate of team.senses.alliesNear(tower.x, tower.y, CREW)) {
    if (mate.health < mate.stats.health * 0.4 || team.isLeaving(mate)) continue;
    crew++;
    health += mate.health * (1 + mate.stats.armor / 100);
    pace += swings(mate);
  }
  if (crew < 2) return false;
  let defenders = 0;
  for (const rival of team.senses.rivals) {
    defenders += team.senses.presence(world, rival, tower.x, tower.y, 20);
  }
  if (defenders > crew - 2 && (fight?.chances ?? 0) < 0.78) return false;
  const seconds = timeToFall(world, tower, pace * WITHOUT_WAVE);
  // The shots grow, but they are spread over the crew.
  return swings(tower) * 1.4 * seconds < health * PRICE;
}

/**
 * The open Daywell, when it falls before those who defend it can do anything about it. Then nothing else counts:
 * no wounds, no Lanterns, no fights.
 */
export function lastBlow(world: World, bot: Bot): Unit | null {
  const { unit, team, skill, fight } = bot;
  if (skill.macro === 0) return null;
  const well = world.match!.structures.find(
    ({ team: side, spawn }) => side !== unit.team && spawn.tier === TIER.daywell,
  );
  if (!well?.alive || well.guarded || bot.distanceTo(well) > CREW) return null;
  const foes = fight?.foes.length ?? 0;
  if (foes === 0) return well;
  if (skill.macro < 3) return null;
  let pace = 0;
  for (const mate of team.senses.alliesNear(well.x, well.y, CREW)) pace += swings(mate);
  const share = isEscorted(world, bot, well) ? 1 : WITHOUT_WAVE;
  const seconds = timeToFall(world, well, pace * share);
  return seconds < 3 + (fight?.chances ?? 0) * 12 ? well : null;
}

/** The building in a lane or behind it that can be attacked next. In the base every way leads to every building. */
export function nextBuilding(world: World, bot: Bot, lane: number, s: number): Unit | null {
  const { unit, team } = bot;
  const inBase = s > team.lanes[lane].length - BASE;
  let best: Unit | null = null;
  let bestScore = Infinity;
  for (const building of world.match!.structures) {
    const { spawn, alive, guarded, stats } = building;
    if (building.team === unit.team || !alive || guarded) continue;
    if (spawn.lane !== lane && !(inBase && (spawn.lane === -1 || spawn.tier === 3))) continue;
    const gap = hypot(building.x - unit.x, building.y - unit.y);
    const reach = inBase ? 32 : unit.stats.range + building.def.radius + 5;
    if (gap > reach) continue;
    // The Daywell ends it. Everything else: what is close, and what others have begun.
    const worth = building.def.attack ? 0 : spawn.lane === -1 ? -40 : 8;
    const score = gap + (building.health / stats.health) * 12 + worth;
    if (score >= bestScore) continue;
    best = building;
    bestScore = score;
  }
  return best;
}
