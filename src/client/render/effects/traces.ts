import type { SnapshotBuffer } from '../../game/snapshots.ts';
import type { Decals } from './decals.ts';
import { fallbackLook, SHOT_HEIGHT, type ShotLook, shotLooks, VIOLET } from './looks.ts';
import type { Particles } from './particles.ts';
import { Streaks } from './streaks.ts';

interface Trace {
  look: ShotLook;
  startX: number;
  startY: number;
  startHeight: number;
  x: number;
  y: number;
  seen: boolean;
  left: number;
}

/** Draws every flying shot as a light trace that lingers for a moment after the hit. */
export class ShotTraces {
  readonly streaks = new Streaks();
  private readonly traces = new Map<number, Trace>();
  private readonly particles: Particles;
  private readonly decals: Decals;

  constructor(particles: Particles, decals: Decals) {
    this.particles = particles;
    this.decals = decals;
  }

  update(state: SnapshotBuffer, dt: number): void {
    for (const trace of this.traces.values()) trace.seen = false;
    for (let i = 0; i < state.projectileCount; i++) {
      const shot = state.projectiles[i];
      let trace = this.traces.get(shot.id);
      if (!trace) {
        const look = shotLooks[shot.visual] ?? fallbackLook;
        trace = {
          look,
          startX: shot.x,
          startY: shot.y,
          startHeight: SHOT_HEIGHT,
          x: 0,
          y: 0,
          seen: true,
          left: look.linger,
        };
        this.traces.set(shot.id, trace);
      }
      trace.x = shot.x;
      trace.y = shot.y;
      trace.seen = true;
      if (shot.visual === 'straw.bolt') {
        this.decals.add(2, shot.x, shot.y, 0.9, 0.9, 0, [0.7, 0.5, 1, 0.5]);
        this.particles.emit({
          x: shot.x,
          y: SHOT_HEIGHT,
          z: -shot.y,
          life: 0.12,
          from: 1.5,
          to: 0.9,
          color: VIOLET,
          glow: 1,
        });
      }
    }
    this.streaks.begin();
    for (const [id, trace] of this.traces) {
      if (!trace.seen) trace.left -= dt;
      if (trace.left <= 0) {
        this.traces.delete(id);
        continue;
      }
      const { look } = trace;
      const dx = trace.x - trace.startX;
      const dy = trace.y - trace.startY;
      const length = Math.hypot(dx, dy);
      if (length < 0.05) continue;
      const fade = trace.seen ? 1 : trace.left / look.linger;
      const back = Math.min(length, look.tail) * (0.4 + 0.6 * fade);
      const { color } = look;
      this.streaks.add(
        trace.x - (dx / length) * back,
        SHOT_HEIGHT,
        -(trace.y - (dy / length) * back),
        trace.x,
        SHOT_HEIGHT,
        -trace.y,
        look.width * (0.35 + 0.65 * fade),
        [color[0], color[1], color[2], fade],
      );
    }
    this.streaks.end();
  }
}
