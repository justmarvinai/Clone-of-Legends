/** Paints light, smoke and streaks onto a picture. Coordinates go from 0 to 1, y points down. */
export class Brush {
  private readonly pen: CanvasRenderingContext2D;
  private readonly size: number;
  private seed: number;

  constructor(pen: CanvasRenderingContext2D, size: number, seed: number) {
    this.pen = pen;
    this.size = size;
    this.seed = seed;
  }

  /** Same picture on every run. */
  random(min = 0, max = 1): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return min + (this.seed / 2147483647) * (max - min);
  }

  /** Dark at the rim, light around (x, y). */
  backdrop(inner: string, middle: string, outer: string, x = 0.5, y = 0.45): void {
    const { pen, size } = this;
    const paint = pen.createRadialGradient(x * size, y * size, 0, x * size, y * size, size * 0.75);
    paint.addColorStop(0, inner);
    paint.addColorStop(0.5, middle);
    paint.addColorStop(1, outer);
    pen.globalCompositeOperation = 'source-over';
    pen.fillStyle = paint;
    pen.fillRect(0, 0, size, size);
    // Broad strokes keep the background from looking like a computed gradient.
    pen.globalCompositeOperation = 'soft-light';
    for (let i = 0; i < 90; i++) {
      pen.strokeStyle = i % 2 ? '#ffffff30' : '#00000030';
      pen.lineWidth = this.random(0.02, 0.07) * size;
      const sx = this.random() * size;
      const sy = this.random() * size;
      const angle = Math.atan2(sy - y * size, sx - x * size) + Math.PI / 2;
      const length = this.random(0.05, 0.16) * size;
      pen.beginPath();
      pen.moveTo(sx - Math.cos(angle) * length, sy - Math.sin(angle) * length);
      pen.lineTo(sx + Math.cos(angle) * length, sy + Math.sin(angle) * length);
      pen.stroke();
    }
  }

  glow(x: number, y: number, radius: number, color: string, strength = 1): void {
    const { pen, size } = this;
    const paint = pen.createRadialGradient(x * size, y * size, 0, x * size, y * size, radius * size);
    paint.addColorStop(0, color);
    paint.addColorStop(0.3, `${color}90`);
    paint.addColorStop(1, `${color}00`);
    pen.globalCompositeOperation = 'lighter';
    pen.globalAlpha = strength;
    pen.fillStyle = paint;
    pen.fillRect(0, 0, size, size);
    pen.globalAlpha = 1;
  }

  /** Pointed stroke of light, thin at the start and wide at `share` of its length. */
  streak(x0: number, y0: number, x1: number, y1: number, width: number, color: string, share = 0.85): void {
    const { pen, size } = this;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const length = Math.hypot(dx, dy);
    const nx = (-dy / length) * width * 0.5;
    const ny = (dx / length) * width * 0.5;
    const mx = x0 + dx * share;
    const my = y0 + dy * share;
    pen.globalCompositeOperation = 'lighter';
    for (const [scale, tint, alpha] of [
      [2.4, color, 0.25],
      [1, color, 0.9],
      [0.45, '#fff6dc', 1],
    ] as const) {
      pen.globalAlpha = alpha;
      pen.fillStyle = tint;
      pen.beginPath();
      pen.moveTo(x0 * size, y0 * size);
      pen.quadraticCurveTo((mx + nx * scale) * size, (my + ny * scale) * size, x1 * size, y1 * size);
      pen.quadraticCurveTo((mx - nx * scale) * size, (my - ny * scale) * size, x0 * size, y0 * size);
      pen.fill();
    }
    pen.globalAlpha = 1;
  }

  star(x: number, y: number, radius: number, color: string, points = 8): void {
    const turn = this.random(0, Math.PI);
    for (let i = 0; i < points; i++) {
      const angle = turn + (i / points) * Math.PI * 2;
      const far = radius * (i % 2 ? 0.55 : 1) * this.random(0.8, 1.1);
      this.streak(x + Math.cos(angle) * far, y + Math.sin(angle) * far, x, y, radius * 0.24, color, 0.8);
    }
    this.glow(x, y, radius * 0.7, '#fff0c8');
  }

  smoke(x: number, y: number, radius: number, color: string, puffs = 40): void {
    const { pen, size } = this;
    pen.globalCompositeOperation = 'source-over';
    for (let i = 0; i < puffs; i++) {
      const angle = i * 2.4;
      const far = radius * Math.sqrt(i / puffs);
      const px = (x + Math.cos(angle) * far) * size;
      const py = (y + Math.sin(angle) * far * 0.8) * size;
      const r = radius * this.random(0.35, 0.6) * size;
      const paint = pen.createRadialGradient(px - r * 0.3, py - r * 0.35, 0, px, py, r);
      paint.addColorStop(0, `${color}cc`);
      paint.addColorStop(0.55, `${color}66`);
      paint.addColorStop(1, `${color}00`);
      pen.fillStyle = paint;
      pen.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }

  /** Solid painted shape: a soft outline through the points, or straight edges with `sharp`. */
  shape(points: readonly (readonly [number, number])[], top: string, bottom = top, sharp = false): void {
    const { pen, size } = this;
    const heights = points.map(([, y]) => y * size);
    const paint = pen.createLinearGradient(0, Math.min(...heights), 0, Math.max(...heights));
    paint.addColorStop(0, top);
    paint.addColorStop(1, bottom);
    const count = points.length;
    pen.beginPath();
    for (let i = 0; i <= count; i++) {
      const [x, y] = points[i % count];
      const [nx, ny] = points[(i + 1) % count];
      if (sharp) pen.lineTo(x * size, y * size);
      else if (i === 0) pen.moveTo(((x + nx) / 2) * size, ((y + ny) / 2) * size);
      else pen.quadraticCurveTo(x * size, y * size, ((x + nx) / 2) * size, ((y + ny) / 2) * size);
    }
    pen.closePath();
    pen.globalCompositeOperation = 'source-over';
    pen.lineJoin = 'round';
    pen.lineWidth = size * 0.028;
    pen.strokeStyle = '#0a070d90';
    pen.stroke();
    pen.fillStyle = paint;
    pen.fill();
  }

  /** A line of light through the points that swells from `thin` to `wide`. */
  trail(points: readonly (readonly [number, number])[], thin: number, wide: number, color: string): void {
    const { pen, size } = this;
    pen.lineCap = 'round';
    pen.strokeStyle = color;
    // Fine steps along a soft curve; every pass is drawn as one light, so joints do not shine.
    for (const [scale, alpha, mode] of [
      [2.2, 0.05, 'lighter'],
      [1, 1, 'source-over'],
    ] as const) {
      pen.globalCompositeOperation = mode;
      pen.globalAlpha = alpha;
      const steps = (points.length - 1) * 14;
      let [px, py] = points[0];
      for (let i = 1; i <= steps; i++) {
        const [x, y] = along(points, i / 14);
        pen.lineWidth = (thin + (wide - thin) * (i / steps)) * scale * size;
        pen.beginPath();
        pen.moveTo(px * size, py * size);
        pen.lineTo(x * size, y * size);
        pen.stroke();
        [px, py] = [x, y];
      }
    }
    pen.globalAlpha = 1;
  }

  /** Part of a ring, angles in degrees, 0 to the right, clockwise. */
  arc(x: number, y: number, radius: number, from: number, to: number, width: number, color: string): void {
    const { pen, size } = this;
    pen.globalCompositeOperation = 'lighter';
    for (const [scale, alpha] of [
      [2.6, 0.22],
      [1, 0.95],
    ]) {
      pen.globalAlpha = alpha;
      pen.strokeStyle = color;
      pen.lineCap = 'round';
      pen.lineWidth = width * scale * size;
      pen.beginPath();
      pen.arc(x * size, y * size, radius * size, (from * Math.PI) / 180, (to * Math.PI) / 180);
      pen.stroke();
    }
    pen.globalAlpha = 1;
  }

  sparks(x: number, y: number, count: number, reach: number, color: string): void {
    for (let i = 0; i < count; i++) {
      const angle = this.random(0, Math.PI * 2);
      const near = reach * this.random(0.35, 0.7);
      const far = near + reach * this.random(0.1, 0.35);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      this.streak(x + cos * near, y + sin * near, x + cos * far, y + sin * far, 0.022, color);
    }
  }

  vignette(): void {
    const { pen, size } = this;
    const paint = pen.createRadialGradient(size / 2, size / 2, size * 0.3, size / 2, size / 2, size * 0.72);
    paint.addColorStop(0, '#0000');
    paint.addColorStop(1, '#08060cb0');
    pen.globalCompositeOperation = 'source-over';
    pen.fillStyle = paint;
    pen.fillRect(0, 0, size, size);
  }
}

/** Point on the soft curve through all points, `t` counts points. */
function along(points: readonly (readonly [number, number])[], t: number): [number, number] {
  const i = Math.min(Math.floor(t), points.length - 2);
  const f = t - i;
  const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[Math.max(0, Math.min(points.length - 1, i + k))]);
  const mix = (n: 0 | 1) =>
    0.5 *
    (2 * b[n] +
      (c[n] - a[n]) * f +
      (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * f ** 2 +
      (3 * b[n] - a[n] - 3 * c[n] + d[n]) * f ** 3);
  return [mix(0), mix(1)];
}
