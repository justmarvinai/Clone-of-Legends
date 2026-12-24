import { atRank } from '../sim/core/defs.ts';
import type { Unit } from '../sim/core/unit.ts';
import type { World } from '../sim/core/world.ts';
import { attackInterval } from '../sim/systems/combat.ts';
import { canCast, currentSpeed, hasStatus, isAirborne } from '../sim/systems/status.ts';
import { canSee } from '../sim/systems/vision.ts';
import {
  ABILITY_SLOTS,
  ABILITY_STRIDE,
  ACTION,
  BARRIER_STRIDE,
  FLAG,
  PROJECTILE_STRIDE,
  snapshotLength,
  UNIT_STRIDE,
  ZONE_STRIDE,
} from './protocol.ts';

/** Turns the world into flat numbers. Only what the player's team may know goes in. */
export class SnapshotEncoder {
  private readonly names = new Map<string, number>();
  readonly visuals: string[] = [];
  units = 0;
  projectiles = 0;
  zones = 0;
  barriers = 0;

  private visualIndex(name: string): number {
    let index = this.names.get(name);
    if (index === undefined) {
      index = this.visuals.length;
      this.visuals.push(name);
      this.names.set(name, index);
    }
    return index;
  }

  encode(world: World, player: Unit, spare: ArrayBuffer | undefined): ArrayBuffer {
    const { team } = player;
    // Shots and areas of the other side are only shown where the team can see.
    const known = (source: Unit, x: number, y: number) =>
      source.team === team || team === 2 || !world.sight || world.sight.sees(team, x, y);
    let activeShots = 0;
    for (const shot of world.projectiles) if (shot.active) activeShots++;
    const length = snapshotLength(world.units.length, activeShots, world.zones.length, world.barriers.length);
    const size = Float32Array.BYTES_PER_ELEMENT;
    const fits = spare && spare.byteLength >= length * size;
    const buffer = fits ? spare : new ArrayBuffer(Math.ceil(length * 1.5) * size);
    const out = new Float32Array(buffer);
    let at = writeAbilities(world, player, out);
    this.units = 0;
    for (const unit of world.units) {
      if (!canSee(world, player.team, unit)) continue;
      writeUnit(world, unit, out, at);
      // Nobody tells the other side what is behind the mask.
      if (unit.guise >= 0 && unit.team !== team) out[at + 1] = unit.guise;
      at += UNIT_STRIDE;
      this.units++;
    }
    this.projectiles = 0;
    for (const shot of world.projectiles) {
      if (!shot.active || !known(shot.source, shot.x, shot.y)) continue;
      out[at] = shot.id;
      out[at + 1] = this.visualIndex(shot.visual);
      out[at + 2] = shot.x;
      out[at + 3] = shot.y;
      out[at + 4] = shot.dirX;
      out[at + 5] = shot.dirY;
      out[at + 6] = shot.radius;
      at += PROJECTILE_STRIDE;
      this.projectiles++;
    }
    this.zones = 0;
    for (const zone of world.zones) {
      if (!known(zone.source, zone.x, zone.y)) continue;
      out[at] = zone.id;
      out[at + 1] = this.visualIndex(zone.visual);
      out[at + 2] = zone.x;
      out[at + 3] = zone.y;
      out[at + 4] = zone.radius;
      out[at + 5] = zone.until - world.time;
      out[at + 6] = zone.source.team;
      at += ZONE_STRIDE;
      this.zones++;
    }
    this.barriers = 0;
    for (const barrier of world.barriers) {
      if (!known(barrier.source, barrier.x, barrier.y)) continue;
      out[at] = barrier.id;
      out[at + 1] = this.visualIndex(barrier.visual);
      out[at + 2] = barrier.x;
      out[at + 3] = barrier.y;
      out[at + 4] = barrier.dirX;
      out[at + 5] = barrier.dirY;
      out[at + 6] = barrier.half;
      out[at + 7] = barrier.until - world.time;
      out[at + 8] = barrier.source.team;
      at += BARRIER_STRIDE;
      this.barriers++;
    }
    return buffer;
  }
}

function writeAbilities(world: World, player: Unit, out: Float32Array): number {
  for (let i = 0; i < ABILITY_SLOTS.length; i++) {
    const at = i * ABILITY_STRIDE;
    const ability = player.abilities.find(({ slot }) => slot === ABILITY_SLOTS[i]);
    if (!ability) {
      out.fill(0, at, at + ABILITY_STRIDE);
      out[at] = -1;
      continue;
    }
    const mana = atRank(ability.def.mana, ability.rank);
    out[at] = ability.rank;
    out[at + 1] = Math.max(0, ability.readyAt - world.time);
    out[at + 2] = ability.duration;
    out[at + 3] = mana;
    const free = canCast(player) || ability.def.whileControlled;
    const open = !ability.def.whyNot?.(world, player);
    out[at + 4] = free && open && (world.freeMana(player) || player.mana >= mana) ? 1 : 0;
  }
  return ABILITY_SLOTS.length * ABILITY_STRIDE;
}

function writeUnit(world: World, unit: Unit, out: Float32Array, at: number): void {
  let flags = 0;
  if (unit.alive) flags |= FLAG.alive;
  if (unit.moving) flags |= FLAG.moving;
  if (isAirborne(unit)) flags |= FLAG.airborne;
  if (hasStatus(unit, 'slow')) flags |= FLAG.slowed;
  if (hasStatus(unit, 'root')) flags |= FLAG.rooted;
  if (hasStatus(unit, 'stun')) flags |= FLAG.stunned;
  if (hasStatus(unit, 'silence')) flags |= FLAG.silenced;
  if (hasStatus(unit, 'disarm')) flags |= FLAG.disarmed;

  if (unit.guarded) flags |= FLAG.guarded;
  if (unit.stealthUntil > world.time || (unit.def.hidden && world.time - unit.bornAt > 1))
    flags |= FLAG.hidden;
  if (unit.brush !== 0) flags |= FLAG.brush;
  if (unit.cast?.ability.def.channel) flags |= FLAG.channel;

  let action: number = ACTION.none;
  let progress = 0;
  let castSlot = -1;
  if (unit.cast) {
    action = ACTION.cast;
    castSlot = ABILITY_SLOTS.indexOf(unit.cast.ability.slot);
    const length = unit.cast.releaseAt - unit.cast.startedAt;
    progress = length > 0 ? (world.time - unit.cast.startedAt) / length : 1;
  } else if (unit.attackHitsAt > 0) {
    action = ACTION.attack;
    progress = (world.time - unit.attackStartedAt) / (unit.attackHitsAt - unit.attackStartedAt);
  }
  let shield = 0;
  for (const { amount } of unit.shields) shield += amount;

  out[at] = unit.id;
  out[at + 1] = unit.defIndex;
  out[at + 2] = unit.team;
  out[at + 3] = unit.x;
  out[at + 4] = unit.y;
  out[at + 5] = unit.facing;
  out[at + 6] = unit.lift;
  out[at + 7] = unit.health;
  out[at + 8] = unit.stats.health;
  out[at + 9] = unit.mana;
  out[at + 10] = unit.stats.mana;
  out[at + 11] = shield;
  out[at + 12] = unit.level;
  out[at + 13] = flags;
  out[at + 14] = action;
  out[at + 15] = progress;
  out[at + 16] = castSlot;
  out[at + 17] = unit.target;
  out[at + 18] = unit.stats.range;
  out[at + 19] = currentSpeed(unit);
  out[at + 20] = attackInterval(unit);
  out[at + 21] = unit.memory.gauge ?? 0;
  out[at + 22] = unit.walking ? unit.goalX : unit.x;
  out[at + 23] = unit.walking ? unit.goalY : unit.y;
  out[at + 24] = unit.stance;
  out[at + 25] = unit.marks;
}
