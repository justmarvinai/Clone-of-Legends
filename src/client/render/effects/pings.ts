import { Color } from 'three';
import type { PingKind } from '../../../sim/core/commands.ts';
import type { SimEvent } from '../../../sim/core/events.ts';
import { PING_TONES } from '../../ui/minimap/signs.ts';
import { Signs } from '../overlay/signs.ts';
import type { EffectKit } from './kit.ts';
import type { Rgba } from './particles.ts';

type PingEvent = Extract<SimEvent, { type: 'ping' }>;

const LIFE = 3.6;

const lights = Object.fromEntries(
  Object.entries(PING_TONES).map(([kind, tone]) => {
    const { r, g, b } = new Color(tone);
    return [kind, [r * 2.4, g * 2.4, b * 2.4, 1]];
  }),
) as unknown as Record<PingKind, Rgba>;

/** Marks that allies set on the field: a ring, a thread of light and a sign above it. */
export class Pings {
  readonly signs = new Signs(PING_TONES);
  private readonly open: { event: PingEvent; at: number }[] = [];

  add(kit: EffectKit, event: PingEvent): void {
    this.open.push({ event, at: kit.time });
    const color = lights[event.ping];
    for (let i = 0; i < 3; i++) kit.after(i * 0.45, () => kit.wave(event.x, event.y, 3.2, 0.8, color));
  }

  update(kit: EffectKit, width: number, height: number): void {
    const { signs, open } = this;
    signs.begin(width, height);
    for (let i = open.length - 1; i >= 0; i--) {
      const { event, at } = open[i];
      const age = (kit.time - at) / LIFE;
      if (age >= 1) {
        open.splice(i, 1);
        continue;
      }
      // A ping on a unit goes with it.
      const target = event.target ? kit.actors.get(event.target) : undefined;
      const { x, y } = target?.seen ? target.view : event;
      const alpha = Math.min(1, (1 - age) * 4);
      const [r, g, b] = lights[event.ping];
      kit.decals.ring(x, y, 1.1, [r, g, b, alpha * 0.9], 0.08, 0.15);
      kit.streaks.add(x, 0.05, -y, x, 3.1, -y, 0.22, [r * 0.6, g * 0.6, b * 0.6, alpha]);
      const pop = 1 + 0.8 * Math.exp(-age * 28);
      signs.add(event.ping, x, 3.9 + Math.sin(kit.time * 4) * 0.14, y, pop, alpha);
    }
    signs.end();
  }
}
