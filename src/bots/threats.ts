/** Dangerous things a team can see coming: shots in the air, wind-ups, circles about to go off. */

import { atRank } from '../sim/core/defs.ts';
import type { SimEvent } from '../sim/core/events.ts';
import { hypot } from '../sim/core/math.ts';
import { abilityIn, type Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import type { Projectile } from '../sim/systems/projectiles.ts';
import { canSee } from '../sim/systems/vision.ts';
import { punch, swings } from './estimate.ts';
import { profileOf } from './profiles/index.ts';
import { likelyRank, type Senses } from './senses.ts';

export interface Threat {
  key: string;
  source: number;
  shape: 'line' | 'circle';
  /** Start of the line, or middle of the circle. */
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  length: number;
  /** Half of the width, or the radius. */
  reach: number;
  /** When it goes off. Shots in the air count from now. */
  strikesAt: number;
  /** Units per second along the line, 0 when it strikes everywhere at once. */
  speed: number;
  /** Since when it can be seen coming. */
  since: number;
  /** Raw damage as far as anybody can guess, and whether it stops whoever is struck. */
  harm: number;
  holds: boolean;
  shot: Projectile | null;
}

type CastStart = Extract<SimEvent, { type: 'castStart' }>;

/** Shortest wind-up anybody could react to. */
const NOTICE = 0.1;

export class Threats {
  readonly list: Threat[] = [];
  private readonly senses: Senses;

  constructor(senses: Senses) {
    this.senses = senses;
  }

  /** Runs once per tick before the bots move their hands. */
  update(world: World): void {
    const { list, senses } = this;
    for (const shot of world.projectiles) {
      if (!shot.active || shot.target || shot.radius <= 0 || shot.source.team === senses.team) continue;
      if (world.sight && !world.sight.sees(senses.team, shot.x, shot.y)) continue;
      const key = `shot${shot.id}`;
      if (!list.some((threat) => threat.key === key)) list.push(this.follow(world, key, shot));
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const threat = list[i];
      const { shot } = threat;
      if (shot) {
        // Shots are pooled: the same object may belong to another one by now.
        if (!shot.active || threat.key !== `shot${shot.id}`) list.splice(i, 1);
        else {
          threat.x = shot.x;
          threat.y = shot.y;
          threat.length = shot.remaining;
          threat.strikesAt = world.time;
        }
      } else if (world.time > threat.strikesAt + 0.05) list.splice(i, 1);
    }
  }

  /** A shot whose wind-up was already visible is no news. */
  private follow(world: World, key: string, shot: Projectile): Threat {
    const start = this.list.findIndex(({ source, shape }) => source === shot.source.id && shape === 'line');
    const { since, harm, holds } =
      start >= 0 ? this.list[start] : { since: world.time, harm: swings(shot.source) * 1.5, holds: false };
    if (start >= 0) this.list.splice(start, 1);
    const { x, y, dirX, dirY, remaining, radius, speed } = shot;
    const flight = { x, y, dirX, dirY, length: remaining, reach: radius, speed };
    return {
      key,
      source: shot.source.id,
      shape: 'line',
      ...flight,
      strikesAt: world.time,
      since,
      harm,
      holds,
      shot,
    };
  }

  hear(world: World): void {
    for (const event of world.events) {
      if (event.type === 'castStart') this.begin(world, event);
      else if (event.type === 'castCancel') this.end(event.unit);
      else if (event.type === 'castRelease') {
        // From here on the place is known exactly.
        const threat = this.list.find(({ key }) => key === `cast${event.unit}`);
        if (threat?.shape === 'circle') Object.assign(threat, { x: event.x, y: event.y });
      }
    }
  }

  private end(unit: number): void {
    const index = this.list.findIndex(({ key }) => key === `cast${unit}`);
    if (index >= 0) this.list.splice(index, 1);
  }

  private begin(world: World, event: CastStart): void {
    const caster = world.unit(event.unit);
    if (!caster || caster.team === this.senses.team || event.windup < NOTICE) return;
    if (!canSee(world, this.senses.team, caster)) return;
    const shape = shapeOf(caster, event);
    if (!shape) return;
    this.end(caster.id);
    const key = `cast${caster.id}`;
    const strikesAt = world.time + event.windup + shape.delay;
    const { slot } = event;
    const known = caster.def.kind === 'champion';
    this.list.push({
      key,
      source: caster.id,
      ...shape,
      strikesAt,
      since: world.time,
      harm: known ? punch(caster, slot, likelyRank(caster, slot)) : swings(caster) * 2,
      holds: known && (profileOf(caster.def.id).hold[slot] ?? 0) > 0,
      shot: null,
    });
  }
}

type Shape = Pick<Threat, 'shape' | 'x' | 'y' | 'dirX' | 'dirY' | 'length' | 'reach' | 'speed'> & {
  delay: number;
};

/** Where an ability is about to strike, read from the way it is aimed. Null for harmless ones. */
function shapeOf(caster: Unit, { slot, x, y, dirX, dirY }: CastStart): Shape | null {
  const def = abilityIn(caster, slot)?.def;
  if (!def?.values.damage) return null;
  const rank = caster.hero ? likelyRank(caster, slot) : 1;
  const at = (name: string, other = 0) => (def.values[name] ? atRank(def.values[name], rank) : other);
  const { targeting } = def;
  const line = { shape: 'line', dirX, dirY } as const;
  const circle = { shape: 'circle', dirX, dirY, length: 0, speed: 0 } as const;
  switch (targeting.shape) {
    case 'line': {
      const reach = at(targeting.width) / 2;
      const { x: fromX, y: fromY } = caster;
      return {
        ...line,
        x: fromX,
        y: fromY,
        length: at(targeting.range),
        reach,
        speed: at('speed'),
        delay: 0,
      };
    }
    case 'circle': {
      const range = at(targeting.range);
      const gap = hypot(x - caster.x, y - caster.y);
      const share = gap > range ? range / gap : 1;
      const spot = { x: caster.x + (x - caster.x) * share, y: caster.y + (y - caster.y) * share };
      return { ...circle, ...spot, reach: at(targeting.radius), delay: at('delay') };
    }
    case 'vice': {
      // Two gates that meet: everybody between them is carried to the middle.
      const reach = at(targeting.reach);
      const start = { x: x - dirX * reach, y: y - dirY * reach };
      return { ...line, ...start, length: reach * 2, reach: at(targeting.width) / 2, speed: 0, delay: 0.3 };
    }
    case 'cone': {
      const range = at(targeting.range);
      const spot = { x: caster.x + dirX * range * 0.55, y: caster.y + dirY * range * 0.55 };
      return { ...circle, ...spot, reach: range * 0.62, delay: 0 };
    }
    case 'self':
      if (!def.values.radius) return null;
      return { ...circle, x: caster.x, y: caster.y, reach: at('radius'), delay: 0 };
    default:
      return null;
  }
}

/** Whether somebody of a certain size at a place would be struck. */
export function strikes(threat: Threat, x: number, y: number, radius: number): boolean {
  const dx = x - threat.x;
  const dy = y - threat.y;
  if (threat.shape === 'circle') return hypot(dx, dy) < threat.reach + radius;
  const along = dx * threat.dirX + dy * threat.dirY;
  const aside = Math.abs(dx * threat.dirY - dy * threat.dirX);
  return along > -radius && along < threat.length + radius && aside < threat.reach + radius;
}

/** Seconds until it arrives at a place. */
export function secondsUntil(time: number, threat: Threat, x: number, y: number): number {
  const wait = Math.max(0, threat.strikesAt - time);
  if (threat.speed <= 0) return wait;
  const along = (x - threat.x) * threat.dirX + (y - threat.y) * threat.dirY;
  return wait + Math.max(0, along) / threat.speed;
}
