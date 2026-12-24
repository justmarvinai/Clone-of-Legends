import { useEffect, useRef } from 'react';
import { content } from '../../content/index.ts';
import { borderAt } from '../../sim/core/daylight.ts';
import type { Role } from '../../sim/core/hero.ts';
import { landOf } from '../ui/minimap/land.ts';
import css from './Lobby.module.css';
import { MATCH_MAP } from './launch.ts';

const MAP = content.maps.find(({ id }) => id === MATCH_MAP)!;
const LANE: Partial<Record<Role, number>> = { high: 0, mid: 1, low: 2, support: 2 };
/** Pixels per unit. */
const SCALE = 2.4;

/** Shows where on the map a role belongs, seen from the chosen side. */
export function RoleMap({ role, side }: { role: Role; side: 0 | 1 }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // The first painting of the land takes a moment, the lobby appears before that.
    const timer = setTimeout(() => ref.current && draw(ref.current.getContext('2d')!, role, side));
    return () => clearTimeout(timer);
  }, [role, side]);
  return <canvas ref={ref} className={css.map} width={MAP.width * SCALE} height={MAP.height * SCALE} />;
}

function draw(ctx: CanvasRenderingContext2D, role: Role, side: 0 | 1): void {
  const { width, height } = ctx.canvas;
  const { day, dusk } = landOf(MAP);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(dusk, 0, 0, width, height);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let y = MAP.height / 2; y >= -MAP.height / 2; y -= 2) {
    ctx.lineTo((borderAt([0, 0, 0], y) + MAP.width / 2) * SCALE, (MAP.height / 2 - y) * SCALE);
  }
  ctx.lineTo(0, height);
  ctx.clip();
  ctx.drawImage(day, 0, 0, width, height);
  ctx.restore();
  ctx.fillStyle = '#14131b85';
  ctx.fillRect(0, 0, width, height);

  ctx.setTransform(SCALE, 0, 0, -SCALE, width / 2, height / 2);
  ctx.strokeStyle = ctx.fillStyle = '#ffd27a';
  ctx.lineCap = ctx.lineJoin = 'round';
  const lane = MAP.lanes?.[LANE[role] ?? -1];
  if (lane) {
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < lane.length; i += 2) ctx.lineTo(lane[i], lane[i + 1]);
    ctx.stroke();
  } else {
    for (const camp of MAP.match!.camps.filter((spot) => spot.side === side)) spot(ctx, camp, 6);
  }
  ctx.fillStyle = side === 0 ? '#ffb457' : '#8f9cf0';
  ctx.strokeStyle = '#fff3d8';
  ctx.lineWidth = 2.5;
  const { x, y } = MAP.match!.hearths[side];
  spot(ctx, { x: x * 0.95, y }, 9);
  ctx.stroke();
}

function spot(ctx: CanvasRenderingContext2D, { x, y }: { x: number; y: number }, radius: number): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}
