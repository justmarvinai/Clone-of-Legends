import type { World } from '../sim/core/world.ts';
import type { Team } from './team.ts';

/** Minions this far beside the lane still belong to it. */
const LANE_WIDTH = 12;

/** Where the waves of a lane stand, counted from the own end. */
export interface Front {
  /** Furthest own minion and closest enemy minion along the lane. */
  own: number;
  enemy: number;
  /** Own foremost tower and the next enemy one. */
  home: number;
  gate: number;
  ownCount: number;
  enemyCount: number;
}

export function frontOf(world: World, team: Team, lane: number): Front {
  const line = team.lanes[lane];
  const front: Front = {
    own: -1,
    enemy: Infinity,
    home: 6,
    gate: line.length,
    ownCount: 0,
    enemyCount: 0,
  };
  for (const { spawn, team: side, alive, def } of world.match!.structures) {
    if (!alive || (spawn.lane !== lane && spawn.lane !== -1)) continue;
    const { s } = line.project(spawn.x, spawn.y);
    if (side === team.senses.team) {
      if (def.attack) front.home = Math.max(front.home, s);
    } else front.gate = Math.min(front.gate, s);
  }
  for (const unit of team.senses.allies) {
    if ((unit.def.kind !== 'minion' && unit.def.kind !== 'monster') || unit.memory.lane !== lane) continue;
    front.own = Math.max(front.own, line.project(unit.x, unit.y).s);
    front.ownCount++;
  }
  let second = Infinity;
  for (const unit of team.senses.enemies) {
    if (unit.def.kind !== 'minion') continue;
    const { s, gap } = line.project(unit.x, unit.y);
    if (gap > LANE_WIDTH) continue;
    if (s < front.enemy) {
      second = front.enemy;
      front.enemy = s;
    } else second = Math.min(second, s);
    front.enemyCount++;
  }
  // One that ran ahead does not make a front.
  if (front.enemyCount > 2) front.enemy = second;
  return front;
}
