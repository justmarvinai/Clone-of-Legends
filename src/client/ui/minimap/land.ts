import type { Ledge, MapDef } from '../../../sim/core/mapdef.ts';
import { TERRAIN_STEP, Terrain, valueNoise } from '../../../sim/core/terrain.ts';

type Rgb = readonly [number, number, number];

/** Colours of one light. */
interface Palette {
  open: Rgb;
  edge: Rgb;
  rock: Rgb;
  lane: string;
  brush: string;
  water: string;
  seam: string;
  hearth: string;
}

const DAY: Palette = {
  open: [172, 145, 90],
  edge: [104, 80, 55],
  rock: [52, 43, 41],
  lane: '#e2bf7c',
  brush: '#6c7d3a',
  water: '#8fae9e',
  seam: '#c9956a',
  hearth: '#e8bf6d',
};
const DUSK: Palette = {
  open: [96, 104, 156],
  edge: [58, 61, 102],
  rock: [30, 31, 50],
  lane: '#a0a8d6',
  brush: '#3f6f69',
  water: '#4c7cab',
  seam: '#85709f',
  hearth: '#a29ad8',
};

/** Points of the depth table per unit, which is also the resolution of the picture. */
const DETAIL = 1 / TERRAIN_STEP;

/** The map seen from above, once in daylight and once in the dusk. */
export interface LandPictures {
  day: HTMLCanvasElement;
  dusk: HTMLCanvasElement;
}

function canvasOf(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d')!];
}

/** Two chevrons that point down a ledge. */
function arrow(ctx: CanvasRenderingContext2D, { from, to }: Ledge, colour: string): void {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const ux = (to[0] - from[0]) / length;
  const uy = (to[1] - from[1]) / length;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.5;
  for (const far of [0.38, 0.72]) {
    const x = from[0] + (to[0] - from[0]) * far;
    const y = from[1] + (to[1] - from[1]) * far;
    ctx.beginPath();
    ctx.moveTo(x - ux * 2.4 - uy * 2.8, y - uy * 2.4 + ux * 2.8);
    ctx.lineTo(x, y);
    ctx.lineTo(x - ux * 2.4 + uy * 2.8, y - uy * 2.4 - ux * 2.8);
    ctx.stroke();
  }
}

function paint(map: MapDef, terrain: Terrain, palette: Palette): HTMLCanvasElement {
  const { cols, rows } = terrain;
  const [picture, ctx] = canvasOf(cols, rows);
  // Open land first, everything else is painted on top of it and cannot leave it.
  const land = ctx.createImageData(cols, rows);
  const rock = ctx.createImageData(cols, rows);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const depth = terrain.depth[(rows - 1 - row) * cols + col];
      const i = (row * cols + col) * 4;
      const grain = 0.94 + valueNoise(col * 0.16, row * 0.16) * 0.12;
      const inner = Math.min(1, Math.max(0, 0.5 + depth * 0.35));
      for (let c = 0; c < 3; c++) {
        land.data[i + c] = palette.open[c] * grain;
        // The rim of the rock is brighter, so the way through the wild is easy to read.
        rock.data[i + c] = (palette.edge[c] + (palette.rock[c] - palette.edge[c]) * inner) * grain;
      }
      land.data[i + 3] = Math.min(1, Math.max(0, 0.5 - depth)) * 255;
      rock.data[i + 3] = 255;
    }
  }
  ctx.putImageData(land, 0, 0);

  ctx.globalCompositeOperation = 'source-atop';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.save();
  ctx.setTransform(DETAIL, 0, 0, -DETAIL, cols / 2, rows / 2);
  const strip = (points: readonly number[], width: number, colour: string, alpha = 1) => {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    if (points.length === 2) ctx.lineTo(points[0] + 0.01, points[1]);
    ctx.stroke();
  };
  if (map.seam) strip(map.seam, 9, palette.seam, 0.6);
  for (const { points, width } of map.water ?? []) strip(points, width, palette.water, 0.75);
  for (const lane of map.lanes ?? []) strip(lane, 6.5, palette.lane, 0.75);
  for (const { x, y } of map.match?.hearths ?? []) strip([x, y], 14, palette.hearth);
  for (const { points, width } of map.brush ?? []) strip(points, width + 0.6, palette.brush);
  ctx.restore();

  const [under, underCtx] = canvasOf(cols, rows);
  underCtx.putImageData(rock, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-over';
  ctx.drawImage(under, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.setTransform(DETAIL, 0, 0, -DETAIL, cols / 2, rows / 2);
  for (const ledge of map.ledges ?? []) arrow(ctx, ledge, palette.lane);
  ctx.resetTransform();
  return picture;
}

const cache = new Map<string, LandPictures>();

/** Paints the map once. Takes a moment, so it is called while the match is loading. */
export function landOf(map: MapDef): LandPictures {
  let pictures = cache.get(map.id);
  if (!pictures) {
    const terrain = new Terrain(map);
    pictures = { day: paint(map, terrain, DAY), dusk: paint(map, terrain, DUSK) };
    cache.set(map.id, pictures);
  }
  return pictures;
}
