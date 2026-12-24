/** What the bots think right now, for the debug view. Only sent when the match was started with it. */
import type { Bot } from '../bots/bot.ts';
import type { Director } from '../bots/director.ts';
import type { Team } from '../bots/team.ts';
import type { World } from '../sim/core/world.ts';
import type { MindsView, MindView, PlanView } from './protocol.ts';

/** Edge of one square of the danger map. */
const CELL = 10;

export function readMinds(world: World, { bots, teams }: Director): MindsView {
  return { bots: bots.map(mindOf), plans: [planOf(world, teams[0]), planOf(world, teams[1])] };
}

function mindOf({ unit, hero, doing, job, scores, fight, retreating }: Bot): MindView {
  return {
    id: unit.id,
    champion: unit.def.id,
    role: hero.role,
    team: unit.team as 0 | 1,
    alive: unit.alive,
    x: unit.x,
    y: unit.y,
    toX: unit.alive && unit.moving ? unit.path[unit.path.length - 2] : unit.x,
    toY: unit.alive && unit.moving ? unit.path[unit.path.length - 1] : unit.y,
    doing,
    retreating,
    job: job.kind,
    scores: scores.slice(0, 4),
    // Without an enemy around there is nothing to estimate.
    chances: fight && fight.foes.length > 0 ? fight.chances : null,
  };
}

function planOf({ map }: World, { objective, options, influence }: Team): PlanView {
  const cols = Math.ceil(map.width / CELL);
  const rows = Math.ceil(map.height / CELL);
  const danger: number[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = (col + 0.5) * CELL - map.width / 2;
      const y = (row + 0.5) * CELL - map.height / 2;
      danger.push(Math.round(influence.danger(x, y) * 100) / 100);
    }
  }
  return { objective: objective.kind, options: options.slice(0, 4), cols, rows, danger };
}
