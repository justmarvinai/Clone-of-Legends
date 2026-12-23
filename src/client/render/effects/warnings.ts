import type { SimEvent } from '../../../sim/core/events.ts';
import { ABILITY_SLOTS } from '../../../worker/protocol.ts';
import type { UnitActor } from '../units/views.ts';
import { viewer } from '../viewer.ts';
import { type EffectKit, rand } from './kit.ts';
import { GOLD, NIGHTLIGHT } from './looks.ts';
import type { Rgba } from './particles.ts';

type CastStart = Extract<SimEvent, { type: 'castStart' }>;

/** Shortest wind-up that is worth a warning. Faster ones are seen by the movement of the figure. */
const WORTH = 0.4;
const FRIEND: Rgba = [1.6, 1.2, 0.5, 0.5];
const FOE: Rgba = [1.8, 0.3, 0.2, 0.75];

/** Shows on the ground where an ability with a long wind-up will strike. The filled part grows until it does. */
export class Warnings {
  private readonly casts = new Map<number, CastStart>();

  start(event: CastStart): void {
    this.casts.set(event.unit, event);
  }

  draw(kit: EffectKit, actor: UnitActor): void {
    const { view, def } = actor;
    const ability = def.abilities[ABILITY_SLOTS[view.castSlot]];
    if (!ability || ability.windup < WORTH || ability.channel) return;
    const { targeting, values } = ability;
    const { decals } = kit;
    const { x, y, facing, progress } = view;
    const color = view.team === viewer.team ? FRIEND : FOE;
    const dirX = Math.cos(facing);
    const dirY = Math.sin(facing);
    const inner: Rgba = [color[0], color[1], color[2], color[3] * 0.55];
    switch (targeting.shape) {
      case 'line':
        decals.line(
          x,
          y,
          dirX,
          dirY,
          values[targeting.range][0],
          values[targeting.width][0],
          color,
          progress,
        );
        break;
      case 'cone': {
        const [range] = values[targeting.range];
        const [spread] = values[targeting.spread];
        decals.cone(x, y, dirX, dirY, range, spread, color);
        decals.cone(x, y, dirX, dirY, range * progress, spread, inner);
        break;
      }
      case 'circle': {
        const cast = this.casts.get(actor.id);
        if (!cast || cast.ability !== ability.id) return;
        this.circle(kit, cast.x, cast.y, values[targeting.radius][0], progress, color, inner);
        if (def.id === 'eclipse') this.darken(kit, cast.x, cast.y, values[targeting.radius][0], progress);
        break;
      }
      case 'self': {
        const radius = values.radius?.[0];
        if (!radius) return;
        this.circle(kit, x, y, radius, progress, color, inner);
        break;
      }
      default:
        return;
    }
    if (def.kind === 'champion' || def.kind === 'training') this.gather(kit, actor);
  }

  private circle(
    { decals }: EffectKit,
    x: number,
    y: number,
    radius: number,
    progress: number,
    color: Rgba,
    inner: Rgba,
  ): void {
    decals.ring(x, y, radius, color, 0.07, 0.16);
    decals.ring(x, y, radius * progress, inner, 0.05, 0.28);
  }

  /** The place under the Eclipse loses its light before the blow. */
  private darken(kit: EffectKit, x: number, y: number, radius: number, progress: number): void {
    kit.decals.add(8, x, y, radius, radius, 0, [0.03, 0.01, 0.06, 0.6 * progress], 0, 4);
    const angle = rand(0, Math.PI * 2);
    kit.emit({
      x: x + Math.cos(angle) * radius,
      y: 0.2,
      z: -y + Math.sin(angle) * radius,
      vx: -Math.cos(angle) * radius * 2,
      vy: rand(0.5, 2),
      vz: -Math.sin(angle) * radius * 2,
      life: 0.4,
      from: 0.16,
      to: 0.03,
      color: NIGHTLIGHT,
      glow: 1,
    });
  }

  /** Light runs together at the weapon. */
  private gather(kit: EffectKit, { model, view }: UnitActor): void {
    const { x, y, z } = model.socket('muzzle', kit.spot);
    const angle = rand(0, Math.PI * 2);
    const reach = rand(0.7, 1.4);
    kit.emit({
      x: x + Math.cos(angle) * reach,
      y: y + Math.sin(angle) * reach,
      z: z + rand(-0.6, 0.6),
      vx: -Math.cos(angle) * reach * 5,
      vy: -Math.sin(angle) * reach * 5,
      life: 0.2,
      from: 0.09,
      to: 0.03,
      color: GOLD,
      shape: 2,
      glow: 1,
    });
    kit.emit({ x, y, z, life: 0.06, from: 0.4 + view.progress * 1.3, to: 0.3, color: GOLD, glow: 1 });
  }
}
