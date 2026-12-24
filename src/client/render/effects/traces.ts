import { Vector3 } from 'three';
import type { ProjectileView, SnapshotBuffer } from '../../game/snapshots.ts';
import type { UnitActors } from '../units/views.ts';
import { drawnShots } from './champions/index.ts';
import { type DrawnShot, type EffectKit, rand } from './kit.ts';
import { fallbackLook, SHOT_HEIGHT, type ShotLook, shotLooks } from './looks.ts';
import type { Streaks } from './streaks.ts';

interface Trace {
  look: ShotLook;
  startX: number;
  startY: number;
  startHeight: number;
  /** Units between the middle of the shooter and the muzzle. The light starts at the muzzle. */
  lead: number;
  /** Whole way of a shot that flies in an arc. */
  reach: number;
  x: number;
  y: number;
  seen: boolean;
  left: number;
}

const muzzle = new Vector3();

/** Draws every flying shot, most of them as a light trace that lingers for a moment after the hit. */
export class ShotTraces {
  private readonly traces = new Map<number, Trace>();
  /** Shots with a look of their own, with the place where they were seen last. */
  private readonly drawn = new Map<number, { look: DrawnShot; last: ProjectileView; seen: boolean }>();

  update(state: SnapshotBuffer, kit: EffectKit, streaks: Streaks, dt: number): void {
    for (const trace of this.traces.values()) trace.seen = false;
    for (const shot of this.drawn.values()) shot.seen = false;
    for (let i = 0; i < state.projectileCount; i++) {
      const shot = state.projectiles[i];
      const own = drawnShots[shot.visual];
      if (own) {
        this.follow(own, shot);
        own.draw(kit, shot, dt);
        continue;
      }
      let trace = this.traces.get(shot.id);
      if (!trace) {
        trace = this.create(shot.visual, shot.x, shot.y, kit.actors);
        this.traces.set(shot.id, trace);
      }
      trace.x = shot.x;
      trace.y = shot.y;
      trace.seen = true;
    }
    for (const [id, { look, last, seen }] of this.drawn) {
      if (seen) continue;
      this.drawn.delete(id);
      look.end?.(kit, last);
    }
    for (const [id, trace] of this.traces) {
      if (!trace.seen) trace.left -= dt;
      if (trace.left <= 0) this.traces.delete(id);
      else this.draw(trace, kit, streaks);
    }
  }

  private follow(look: DrawnShot, shot: ProjectileView): void {
    const known = this.drawn.get(shot.id);
    if (known) {
      Object.assign(known.last, shot);
      known.seen = true;
    } else this.drawn.set(shot.id, { look, last: { ...shot }, seen: true });
  }

  private create(visual: string, x: number, y: number, actors: UnitActors): Trace {
    const look = shotLooks[visual] ?? fallbackLook;
    const trace: Trace = {
      look,
      startX: x,
      startY: y,
      startHeight: SHOT_HEIGHT,
      lead: 0,
      reach: 0,
      x,
      y,
      seen: true,
      left: look.linger,
    };
    // Shots begin in the middle of whoever fired them.
    for (const { view, model, def } of actors.actors.values()) {
      if (Math.hypot(view.x - x, view.y - y) > 1.2 || !def.attack?.projectileSpeed) continue;
      if (def.attack.visual !== visual && !visual.startsWith(def.look ?? def.id)) continue;
      model.socket('muzzle', muzzle);
      trace.startHeight = muzzle.y;
      trace.lead = Math.hypot(muzzle.x - view.x, -muzzle.z - view.y);
      const target = view.target ? actors.get(view.target)?.view : undefined;
      if (target) trace.reach = Math.hypot(target.x - x, target.y - y);
      break;
    }
    return trace;
  }

  private draw(trace: Trace, kit: EffectKit, streaks: Streaks): void {
    const { look, startX, startY, startHeight, lead } = trace;
    const dx = trace.x - startX;
    const dy = trace.y - startY;
    const length = Math.hypot(dx, dy);
    if (length <= lead) return;
    const fade = trace.seen ? 1 : trace.left / look.linger;
    const back = Math.min(length - lead, look.tail) * (0.4 + 0.6 * fade);
    // High shots come down to chest height on their way.
    const heightAt = (along: number) => {
      if (!look.arc || !trace.reach) {
        return SHOT_HEIGHT + (startHeight - SHOT_HEIGHT) * Math.exp(-(along - lead) / 2.6);
      }
      const share = Math.min(1, along / trace.reach);
      return startHeight + (SHOT_HEIGHT - startHeight) * share + look.arc * 4 * share * (1 - share);
    };
    const { color } = look;
    const tailX = trace.x - (dx / length) * back;
    const tailY = trace.y - (dy / length) * back;
    const height = heightAt(length);
    streaks.add(
      tailX,
      heightAt(length - back),
      -tailY,
      trace.x,
      height,
      -trace.y,
      look.width * (0.35 + 0.65 * fade),
      [color[0], color[1], color[2], fade],
    );
    if (!trace.seen) return;
    if (look.drops) {
      const size = Math.max(0.12, look.width * 0.3);
      kit.emit({
        x: trace.x + rand(-size, size),
        y: height + rand(-size, size),
        z: -trace.y + rand(-size, size),
        vx: (dx / length) * 4,
        vz: (-dy / length) * 4,
        life: rand(0.2, 0.42),
        from: size * rand(0.9, 1.7),
        to: 0.04,
        color: look.drops,
        gravity: 9,
        drag: 2,
        shape: 5,
      });
    }
    if (look.arc) {
      const stone = { x: trace.x, y: height, z: -trace.y, life: 0.05, from: 0.62, to: 0.62 };
      kit.emit({ ...stone, color: [0.52, 0.48, 0.44, 1], shape: 5 });
      return;
    }
    const glow = look.orb ?? look.width * 2.2;
    kit.decals.add(2, trace.x, trace.y, glow * 1.6, glow * 1.6, 0, [
      color[0] * 0.4,
      color[1] * 0.4,
      color[2] * 0.4,
      0.4,
    ]);
    if (!look.orb) return;
    const at = { x: trace.x, y: height, z: -trace.y };
    kit.emit({ ...at, life: 0.04, from: look.orb * 1.5, to: look.orb * 1.4, color, glow: 1 });
    kit.emit({ ...at, life: 0.04, from: look.orb * 0.9, to: look.orb * 0.9, color, shape: 4, glow: 1 });
    if (look.orb > 1) {
      kit.emit({
        x: at.x + rand(-0.2, 0.2),
        y: at.y + rand(-0.2, 0.2),
        z: at.z + rand(-0.2, 0.2),
        life: rand(0.2, 0.45),
        from: 0.24,
        to: 0.02,
        color,
        glow: 1,
      });
    }
  }
}
