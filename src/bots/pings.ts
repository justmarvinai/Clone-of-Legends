/** The player asks, the bots listen: pings of humans become wishes, and somebody answers. */

import type { PingKind } from '../sim/core/commands.ts';
import { hypot } from '../sim/core/math.ts';
import type { World } from '../sim/core/world.ts';
import type { Bot } from './bot.ts';
import type { Team } from './team.ts';

export interface Request {
  kind: 'help' | 'attack' | 'push' | 'giant' | 'danger' | 'careful';
  x: number;
  y: number;
  target: number;
  lane: number;
  until: number;
}

/** Seconds for which a wish counts. */
const LASTS = { help: 9, attack: 8, push: 25, giant: 25, danger: 5, careful: 14 } as const;
/** Nobody answers more often than this. */
const ANSWER_PAUSE = 2.5;
const NEAR = 45;

export function hearPings(world: World, team: Team): void {
  for (const event of world.events) {
    if (event.type !== 'ping' || event.team !== team.senses.team) continue;
    if (!team.humans.some(({ id }) => id === event.unit)) continue;
    const request = toRequest(world, team, event.ping, event.x, event.y, event.target);
    if (!request) continue;
    const same = team.requests.findIndex(({ kind }) => kind === request.kind);
    if (same >= 0) team.requests.splice(same, 1);
    team.requests.push(request);
    answer(world, team, request);
  }
  for (let i = team.requests.length - 1; i >= 0; i--) {
    if (team.requests[i].until <= world.time) team.requests.splice(i, 1);
  }
}

function toRequest(
  world: World,
  team: Team,
  ping: PingKind,
  x: number,
  y: number,
  target: number,
): Request | null {
  const wish = (kind: Request['kind'], lane = -1, id = target): Request => {
    // A new plan of the player may turn the captain around at once.
    if (kind === 'push' || kind === 'giant') team.keepUntil = world.time;
    return { kind, x, y, target: id, lane, until: world.time + LASTS[kind] };
  };
  switch (ping) {
    case 'help':
    case 'coming':
      return wish('help');
    case 'danger':
      return wish('danger');
    case 'missing':
      return wish('careful');
    case 'look': {
      const { match } = world;
      const unit = world.unit(target);
      const giant = [match?.eclipse.unit, match?.colossus.unit, match?.siegeback.unit].find(
        (one) => one?.alive && (one === unit || hypot(one.x - x, one.y - y) < 12),
      );
      if (giant) return wish('giant', -1, giant.id);
      if (unit && unit.team !== team.senses.team && unit.def.kind === 'champion') return wish('attack');
      if (unit?.def.kind === 'structure' && unit.team !== team.senses.team)
        return wish('push', unit.spawn.lane ?? 1);
      return null;
    }
  }
}

/** Whether a bot follows a wish. The player learns the answer from a ping. */
export function follows(bot: Bot, { kind, x, y }: Request): boolean {
  if (!bot.unit.alive || bot.retreating || bot.health < 0.4) return false;
  if (kind === 'push' || kind === 'giant') return true;
  return bot.distanceTo({ x, y }) < NEAR;
}

function answer(world: World, team: Team, request: Request): void {
  const { kind, x, y } = request;
  if (kind === 'danger' || kind === 'careful' || world.time < team.senses.answerAt) return;
  const alive = team.bots.filter(({ unit }) => unit.alive);
  if (alive.length === 0) return;
  const first = [...alive].sort((a, b) => a.distanceTo(request) - b.distanceTo(request));
  const willing = first.find((bot) => follows(bot, request));
  const speaker = willing ?? first[0];
  team.senses.answerAt = world.time + ANSWER_PAUSE;
  const { unit } = speaker;
  // Declining is an answer, too: a warning from where the bot stands.
  if (willing) say(world, speaker, 'coming', x, y);
  else say(world, speaker, 'danger', unit.x, unit.y);
}

/** Speaks after a moment, like somebody who has to read first. */
export function say(world: World, bot: Bot, ping: PingKind, x: number, y: number): void {
  world.later(bot.rng.range(0.5, 1), () => bot.order(world, { type: 'ping', ping, x, y }));
}
