/** Who comes home when enemies are at the own buildings, or on the way there. */
import { TIER } from '../sim/core/mapdef.ts';
import { hypot } from '../sim/core/math.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import type { Bot } from './bot.ts';
import { GROUP_FROM, type Option } from './captain.ts';
import { type Fighter, fighterOf, outcome } from './estimate.ts';
import type { Objective, Team } from './team.ts';

/** So many enemies are a visit, not a stroll. */
const VISIT = 3;
/** Seconds for which a sighting counts, and distance to the next own building at which it is about that building. */
const FRESH = 4;
const CLOSE = 42;
/** Distance to the Daywell at which a visitor has to be answered. */
const DOORSTEP = 26;

/** How a meeting at a place would end: own people against everybody who is or may be there. */
export function meeting(
  world: World,
  team: Team,
  party: readonly Unit[],
  x: number,
  y: number,
  extra: Fighter[] = [],
): number {
  const foes: Fighter[] = [...extra];
  for (const rival of team.senses.rivals) {
    const chance = team.senses.presence(world, rival, x, y, 28);
    if (chance < 0.12) continue;
    const { body, steady, burst, hold } = fighterOf(world.time, rival, false);
    const health = team.senses.memory.get(rival.id)?.health ?? 1;
    const whole = body * (rival.health > 0 ? (health * rival.stats.health) / rival.health : 1);
    foes.push({
      body: whole * chance,
      steady: steady * chance,
      burst: burst * chance,
      hold: hold * chance,
      delay: 0,
    });
  }
  const own = party.map((unit) => team.fighter(world, unit));
  if (own.length === 0) return 0;
  return foes.some(({ body }) => body > 0) ? outcome(own, foes) : 1;
}

/** What is behind the Beacons comes before everything else, giants included. */
const weightOf = (tier: number) => tier * 7 + (tier >= TIER.core ? 9 : 0);

/** Own buildings that enemies are working on. */
export function defences(world: World, team: Team, alive: Bot[], macro: number): Option[] {
  const options: Option[] = [];
  for (const unit of world.match!.structures) {
    if (unit.team !== team.senses.team || !unit.alive || world.time - unit.lastDamagedAt > 4) continue;
    const tier = unit.spawn.tier ?? 0;
    const foes = team.senses.championsNear(unit.x, unit.y, 15).length;
    if (foes === 0 && tier < TIER.gate) continue;
    if (foes <= 1 && tier < TIER.inner) continue;
    // Those who stay in their lanes only come when it is about the base.
    if (macro === 0 && tier < TIER.gate) continue;
    const reach = tier >= TIER.gate ? Infinity : world.time > GROUP_FROM ? 80 : 45;
    const near = alive.filter((bot) => bot.distanceTo(unit) < reach && bot.health > 0.3);
    const party = team.closest(near, unit.x, unit.y, Math.min(5, foes + 2));
    const chance = meeting(
      world,
      team,
      party.map((bot) => bot.unit),
      unit.x,
      unit.y,
    );
    // Nobody throws themselves away for a tower that is lost anyway. The base is another matter.
    if (tier < TIER.gate && chance < 0.3 && macro > 0) continue;
    const score = 48 + weightOf(tier) + foes * 2 + (1 - unit.health / unit.stats.health) * 6;
    const lane = unit.spawn.lane ?? -1;
    const objective: Objective = { kind: 'defend', x: unit.x, y: unit.y, lane };
    options.push({ name: `defend ${lane < 0 ? 'base' : lane}`, objective, score, party, hold: 3 });
  }
  return options;
}

/** Nothing stands in front of the Daywell any more, and somebody is there: everybody comes, and stays until they are gone. */
export function lastStand(world: World, team: Team, alive: Bot[]): Option | null {
  const { structures } = world.match!;
  const well = structures.find(
    ({ team: side, spawn }) => side === team.senses.team && spawn.tier === TIER.daywell,
  );
  if (!well || well.guarded) return null;
  const foes = team.senses.championsNear(well.x, well.y, DOORSTEP).length;
  if (foes === 0) return null;
  const party = alive.filter(({ health }) => health > 0.25);
  const objective: Objective = { kind: 'defend', x: well.x, y: well.y, lane: -1 };
  return { name: 'last stand', objective, score: 96 + foes * 2, party, hold: 3 };
}

/** Several enemies walk towards the base: the best teams go home before the first blow falls. */
export function alarm(world: World, team: Team, alive: Bot[]): Option | null {
  const seen = team.senses.rivals.filter(({ id, alive: up }) => {
    const memory = team.senses.memory.get(id);
    return up && memory && world.time - memory.at < FRESH;
  });
  let goal: Unit | null = null;
  let most = VISIT - 1;
  for (const unit of world.match!.structures) {
    if (unit.team !== team.senses.team || !unit.alive || unit.guarded) continue;
    if ((unit.spawn.tier ?? 0) < TIER.gate) continue;
    const count = seen.filter(({ id }) => {
      const { x, y } = team.senses.memory.get(id)!;
      return hypot(x - unit.x, y - unit.y) < CLOSE;
    }).length;
    const worse = count === most && goal && (unit.spawn.tier ?? 0) > (goal.spawn.tier ?? 0);
    if (count <= most && !worse) continue;
    most = count;
    goal = unit;
  }
  if (!goal) return null;
  const { x, y, spawn } = goal;
  const party = team.closest(
    alive.filter(({ health }) => health > 0.3),
    x,
    y,
    Math.min(5, most + 1),
  );
  const score = 46 + weightOf(spawn.tier ?? 0) + most * 2;
  const objective: Objective = { kind: 'defend', x, y, lane: spawn.lane ?? -1 };
  return { name: 'alarm', objective, score, party, hold: 5 };
}
