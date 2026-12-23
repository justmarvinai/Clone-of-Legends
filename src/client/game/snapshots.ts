import { TICK_RATE } from '../../sim/core/constants.ts';
import type { SimEvent } from '../../sim/core/events.ts';
import { angleDelta } from '../../sim/core/math.ts';
import {
  ABILITY_SLOTS,
  ABILITY_STRIDE,
  type AbilityView,
  BARRIER_STRIDE,
  type FromWorker,
  PROJECTILE_STRIDE,
  UNIT_FIELDS,
  UNIT_STRIDE,
  type UnitView,
  ZONE_STRIDE,
} from '../../worker/protocol.ts';

export const TICK_MS = 1000 / TICK_RATE;
/** Safety margin for uneven message arrival. */
const JITTER_MS = 3;
/** Movement beyond this per tick is a teleport and is not smoothed. */
const SNAP_DISTANCE = 2.2;

export interface ProjectileView {
  id: number;
  visual: string;
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  radius: number;
}

export interface ZoneView {
  id: number;
  visual: string;
  x: number;
  y: number;
  radius: number;
  remaining: number;
  team: number;
}

/** A gate. `half` is half of its width, the direction points across it. */
export interface BarrierView {
  id: number;
  visual: string;
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  half: number;
  remaining: number;
  team: number;
}

interface Frame {
  tick: number;
  ack: number;
  units: UnitView[];
  unitCount: number;
  projectiles: ProjectileView[];
  projectileCount: number;
  zones: ZoneView[];
  zoneCount: number;
  barriers: BarrierView[];
  barrierCount: number;
}

type Snapshot = Extract<FromWorker, { type: 'snapshot' }>;

function blankUnit(): UnitView {
  return Object.fromEntries(UNIT_FIELDS.map((name) => [name, 0])) as unknown as UnitView;
}

/**
 * Receives snapshots and produces a smooth picture for any moment in between.
 * Frames and views are recycled, so playing does not create garbage.
 */
export class SnapshotBuffer {
  private readonly frames: Frame[] = [];
  private readonly pool: Frame[] = [];
  private visuals: string[] = [];
  private offset = Number.NaN;
  private readonly waiting: { tick: number; event: SimEvent }[] = [];

  /** Interpolated state, valid after `sample`. */
  readonly units = new Map<number, UnitView>();
  readonly projectiles: ProjectileView[] = [];
  projectileCount = 0;
  zones: readonly ZoneView[] = [];
  zoneCount = 0;
  readonly barriers: BarrierView[] = [];
  barrierCount = 0;
  readonly abilities: AbilityView[] = ABILITY_SLOTS.map((slot) => ({
    slot,
    rank: -1,
    remaining: 0,
    duration: 0,
    mana: 0,
    usable: false,
  }));
  /** Highest command number that is visible in the current picture. */
  shownAck = 0;
  simTime = 0;
  private readonly alive = new Set<number>();

  push(message: Snapshot, receivedAt: number): void {
    if (message.visuals) this.visuals = message.visuals;
    const sample = receivedAt - message.tick * TICK_MS;
    if (Number.isNaN(this.offset) || Math.abs(sample - this.offset) > 200) this.offset = sample;
    // Follow early arrivals quickly and late ones slowly: lateness is mostly jitter.
    else this.offset += (sample - this.offset) * (sample < this.offset ? 0.2 : 0.02);

    const frame = this.pool.pop() ?? {
      tick: 0,
      ack: 0,
      units: [],
      unitCount: 0,
      projectiles: [],
      projectileCount: 0,
      zones: [],
      zoneCount: 0,
      barriers: [],
      barrierCount: 0,
    };
    this.decode(message, frame);
    this.frames.push(frame);
    if (this.frames.length > 12) this.pool.push(this.frames.shift()!);
    for (const event of message.events) this.waiting.push({ tick: message.tick, event });
  }

  private decode(message: Snapshot, frame: Frame): void {
    const data = new Float32Array(message.buffer);
    frame.tick = message.tick;
    frame.ack = message.ack;
    let at = 0;
    for (const ability of this.abilities) {
      ability.rank = data[at];
      ability.remaining = data[at + 1];
      ability.duration = data[at + 2];
      ability.mana = data[at + 3];
      ability.usable = data[at + 4] > 0;
      at += ABILITY_STRIDE;
    }
    frame.unitCount = message.units;
    for (let i = 0; i < message.units; i++) {
      const unit = reuse(frame.units, i, blankUnit);
      for (let f = 0; f < UNIT_STRIDE; f++) unit[UNIT_FIELDS[f]] = data[at + f];
      at += UNIT_STRIDE;
    }
    frame.projectileCount = message.projectiles;
    for (let i = 0; i < message.projectiles; i++) {
      const shot = reuse(frame.projectiles, i, blankProjectile);
      shot.id = data[at];
      shot.visual = this.visuals[data[at + 1]];
      shot.x = data[at + 2];
      shot.y = data[at + 3];
      shot.dirX = data[at + 4];
      shot.dirY = data[at + 5];
      shot.radius = data[at + 6];
      at += PROJECTILE_STRIDE;
    }
    frame.zoneCount = message.zones;
    for (let i = 0; i < message.zones; i++) {
      const zone = reuse(frame.zones, i, blankZone);
      zone.id = data[at];
      zone.visual = this.visuals[data[at + 1]];
      zone.x = data[at + 2];
      zone.y = data[at + 3];
      zone.radius = data[at + 4];
      zone.remaining = data[at + 5];
      zone.team = data[at + 6];
      at += ZONE_STRIDE;
    }
    frame.barrierCount = message.barriers;
    for (let i = 0; i < message.barriers; i++) {
      const barrier = reuse(frame.barriers, i, blankBarrier);
      barrier.id = data[at];
      barrier.visual = this.visuals[data[at + 1]];
      barrier.x = data[at + 2];
      barrier.y = data[at + 3];
      barrier.dirX = data[at + 4];
      barrier.dirY = data[at + 5];
      barrier.half = data[at + 6];
      barrier.remaining = data[at + 7];
      barrier.team = data[at + 8];
      at += BARRIER_STRIDE;
    }
  }

  /** Builds the picture for `now` and hands every event that has become due to `onEvent`. */
  sample(now: number, onEvent: (event: SimEvent) => void): boolean {
    const { frames } = this;
    if (frames.length === 0) return false;
    const tick = (now - this.offset - TICK_MS - JITTER_MS) / TICK_MS;
    while (frames.length > 2 && frames[1].tick <= tick) this.pool.push(frames.shift()!);
    const from = frames[0];
    const to = frames[1] ?? from;
    const span = to.tick - from.tick;
    const blend = span > 0 ? Math.min(1, Math.max(0, (tick - from.tick) / span)) : 1;
    this.simTime = (from.tick + span * blend) / TICK_RATE;
    this.shownAck = blend > 0 ? to.ack : from.ack;

    this.blendUnits(from, to, blend);
    this.blendProjectiles(from, to, blend);
    this.blendBarriers(from, to, blend);
    this.zones = to.zones;
    this.zoneCount = to.zoneCount;

    let due = 0;
    while (due < this.waiting.length && this.waiting[due].tick <= tick + 0.5)
      onEvent(this.waiting[due++].event);
    if (due > 0) this.waiting.splice(0, due);
    return true;
  }

  private blendUnits(from: Frame, to: Frame, blend: number): void {
    this.alive.clear();
    for (let i = 0; i < to.unitCount; i++) {
      const next = to.units[i];
      let view = this.units.get(next.id);
      if (!view) {
        view = blankUnit();
        this.units.set(next.id, view);
      }
      Object.assign(view, next);
      this.alive.add(next.id);
      const last = findUnit(from, next.id, i);
      if (!last || Math.abs(next.x - last.x) + Math.abs(next.y - last.y) > SNAP_DISTANCE) continue;
      view.x = last.x + (next.x - last.x) * blend;
      view.y = last.y + (next.y - last.y) * blend;
      view.lift = last.lift + (next.lift - last.lift) * blend;
      view.facing = last.facing + angleDelta(last.facing, next.facing) * blend;
      if (last.action === next.action && next.progress > last.progress) {
        view.progress = last.progress + (next.progress - last.progress) * blend;
      }
    }
    for (const id of this.units.keys()) if (!this.alive.has(id)) this.units.delete(id);
  }

  private blendProjectiles(from: Frame, to: Frame, blend: number): void {
    this.projectileCount = to.projectileCount;
    for (let i = 0; i < to.projectileCount; i++) {
      const next = to.projectiles[i];
      const view = reuse(this.projectiles, i, blankProjectile);
      Object.assign(view, next);
      blendInto(view, from.projectiles, from.projectileCount, blend);
    }
  }

  private blendBarriers(from: Frame, to: Frame, blend: number): void {
    this.barrierCount = to.barrierCount;
    for (let i = 0; i < to.barrierCount; i++) {
      const view = reuse(this.barriers, i, blankBarrier);
      Object.assign(view, to.barriers[i]);
      blendInto(view, from.barriers, from.barrierCount, blend);
    }
  }
}

function blendInto(view: Moving, from: readonly Moving[], count: number, blend: number): void {
  for (let j = 0; j < count; j++) {
    const last = from[j];
    if (last.id !== view.id) continue;
    view.x = last.x + (view.x - last.x) * blend;
    view.y = last.y + (view.y - last.y) * blend;
    return;
  }
}

/** Entry `i` of a growing list, created on first use and kept from then on. */
function reuse<T>(list: T[], i: number, create: () => T): T {
  if (i >= list.length) list.push(create());
  return list[i];
}

function blankZone(): ZoneView {
  return { id: 0, visual: '', x: 0, y: 0, radius: 0, remaining: 0, team: 0 };
}

interface Moving {
  id: number;
  x: number;
  y: number;
}

function blankBarrier(): BarrierView {
  return { id: 0, visual: '', x: 0, y: 0, dirX: 1, dirY: 0, half: 0, remaining: 0, team: 0 };
}

function blankProjectile(): ProjectileView {
  return { id: 0, visual: '', x: 0, y: 0, dirX: 1, dirY: 0, radius: 0 };
}

function findUnit(frame: Frame, id: number, guess: number): UnitView | undefined {
  if (guess < frame.unitCount && frame.units[guess].id === id) return frame.units[guess];
  for (let i = 0; i < frame.unitCount; i++) if (frame.units[i].id === id) return frame.units[i];
  return undefined;
}
