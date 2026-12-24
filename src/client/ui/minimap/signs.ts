import type { PingKind } from '../../../sim/core/commands.ts';
import type { GiantView } from '../../../worker/protocol.ts';

export type Sign = 'tower' | 'beacon' | 'daywell' | 'camp' | 'eye' | 'lantern' | GiantView['kind'] | PingKind;

/** Colour of every ping, on the minimap and in the world. */
export const PING_TONES: Record<PingKind, string> = {
  look: '#ffd27a',
  danger: '#ff6a4f',
  coming: '#7fb8ff',
  help: '#8ee07a',
  missing: '#d79bff',
};

/** Outlines from -1 to 1, y goes down. They have to be readable at ten pixels. */
const SHAPES: Record<Sign, string> = {
  tower: 'M-.8-1h.45v.35h.7V-1h.45v.7L.55 0v.55L.8 1H-.8l.25-.45V0L-.8-.3z',
  beacon: 'M0-1.1C.75-.35.85 0 .55.5H1L.6 1H-.6L-1 .5h.45C-.85 0-.75-.35 0-1.1z',
  daywell:
    'M0-1.15.28-.62.8-.8.62-.28 1.15 0 .62.28.8.8.28.62 0 1.15-.28.62-.8.8-.62.28-1.15 0-.62-.28-.8-.8-.28-.62z',
  camp: 'M0-1 .85-.1.5.9h-1L-.85-.1z',
  eye: 'M-1.1 0C-.5-.85.5-.85 1.1 0 .5.85-.5.85-1.1 0z',
  lantern: 'M0-1 .75 0 0 1-.75 0z',
  colossus: 'M-.4-1h.8v.4L1-.3l.2 1H.75L.6.1v.9H.15V.5h-.3V1H-.6V.1L-.75.7H-1.2l.2-1 .6-.3z',
  siegeback:
    'M-1.1.5-.85-.15-.55-.05-.4-.75-.05-.25.2-.9.45-.25.8-.5v.65l.4.15-.1.35H.85V1H.45V.55h-.9V1H-.85V.5z',
  eclipse: 'M0-1A1 1 0 1 0 0 1 1 1 0 1 0 0-1zM.2-.72A.75.75 0 1 1-.38.55.8.8 0 0 0 .2-.72z',
  look: 'M0-1 .8 0H.35v1h-.7V0H-.8z',
  danger: 'M0-1 1.05.85h-2.1z',
  coming: 'M-1-.3H0V-.9L1 0 0 .9V.3h-1z',
  help: 'M-.35-1h.7v.65H1v.7H.35V1h-.7V.35H-1v-.7h.65z',
  missing: 'M-.7-.4A.7.7 0 1 1 .3.25V.5h-.6V-.15a.3.3 0 1 0-.05-.3zM-.3.65h.6v.4h-.6z',
};

const paths = new Map<Sign, Path2D>();

export function drawSign(
  ctx: CanvasRenderingContext2D,
  sign: Sign,
  x: number,
  y: number,
  size: number,
  colour: string,
  alpha: number,
): void {
  let path = paths.get(sign);
  if (!path) {
    path = new Path2D(SHAPES[sign]);
    paths.set(sign, path);
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.lineWidth = 0.5;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#17161f';
  ctx.stroke(path);
  ctx.fillStyle = colour;
  ctx.fill(path, 'evenodd');
  ctx.restore();
}
