import type { PingKind } from '../../sim/core/commands.ts';

/** Pixels the mouse has to leave the middle of the ping wheel before a direction counts. */
export const PING_DEAD_ZONE = 34;

/** Direction of each kind on the wheel, clockwise from the top. */
export const PING_WHEEL: readonly PingKind[] = ['danger', 'coming', 'help', 'missing'];

/** Which ping a mouse movement away from the middle means. Screen pixels, y goes down. */
export function pingFor(dx: number, dy: number): PingKind {
  if (Math.hypot(dx, dy) < PING_DEAD_ZONE) return 'look';
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'coming' : 'missing';
  return dy > 0 ? 'help' : 'danger';
}
