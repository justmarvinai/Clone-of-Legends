import type { Brush } from './brush.ts';
import type { Shot } from './shots.ts';

/** Talismans and the way home: signs anyone can use, so they are painted instead of posed. */

type Point = [number, number];

const painted = (backdrop: Shot['backdrop'], front: Shot['front']): Shot => ({
  models: [],
  camera: { around: 0, above: 0, far: 5 },
  backdrop,
  front,
});

/** Shape given around the origin, then turned, scaled and moved. */
const place = (points: Point[], x: number, y: number, scale: number, degrees = 0): Point[] => {
  const cos = Math.cos((degrees * Math.PI) / 180) * scale;
  const sin = Math.sin((degrees * Math.PI) / 180) * scale;
  return points.map(([px, py]) => [x + px * cos - py * sin, y + px * sin + py * cos]);
};

const FLAME: Point[] = [
  [0, 0.5],
  [-0.4, 0.42],
  [-0.44, 0.05],
  [-0.2, -0.2],
  [-0.06, -0.85],
  [0.14, -0.4],
  [0.32, -0.36],
  [0.42, 0.1],
  [0.36, 0.42],
];

function flame(b: Brush, x: number, y: number, size: number, lean = 0): void {
  b.glow(x, y, size * 0.95, '#ff7a28', 0.5);
  b.shape(place(FLAME, x, y, size, lean), '#ff9a34', '#d8401c');
  b.shape(place(FLAME, x + size * 0.02, y + size * 0.14, size * 0.55, lean), '#fff0a8', '#ffc24a');
}

/** Oval link of a chain. A gap opens it on one side. */
function link(b: Brush, x: number, y: number, degrees: number, open = false): void {
  const points: Point[] = [];
  for (let i = open ? 3 : 0; i <= (open ? 21 : 24); i++) {
    const a = (i / 24) * Math.PI * 2;
    points.push([Math.cos(a) * 0.15, Math.sin(a) * 0.092]);
  }
  const at = place(points, x, y, 1, degrees);
  b.trail(at, 0.075, 0.075, '#17121f');
  b.trail(at, 0.05, 0.05, '#8d93ad');
  b.trail(
    at.map(([px, py]) => [px - 0.006, py - 0.009]),
    0.016,
    0.016,
    '#e4e8f8',
  );
}

export const talismanShots: Record<string, Shot> = {
  icon_talisman_cinder_trail: painted(['#a8452e', '#4a1b2a', '#160b16', 0.6, 0.3], (b) => {
    // The path burns behind the runner and grows towards us.
    b.trail(
      [
        [0.76, 0.2],
        [0.62, 0.32],
        [0.68, 0.48],
        [0.44, 0.66],
        [0.36, 0.95],
      ],
      0.03,
      0.24,
      '#7a2a1c',
    );
    flame(b, 0.77, 0.19, 0.16, 8);
    flame(b, 0.57, 0.29, 0.23, 10);
    flame(b, 0.74, 0.47, 0.33, 8);
    flame(b, 0.38, 0.66, 0.5, 10);
    b.sparks(0.5, 0.45, 9, 0.45, '#ffb04a');
  }),

  icon_talisman_shared_breath: painted(['#5fae7c', '#1f5a5c', '#0a1c26', 0.5, 0.62], (b) => {
    // One breath parts into two.
    for (const q of [-1, 1]) {
      const curl: Point[] = [
        [0.5, 0.92],
        [0.5 + q * 0.02, 0.7],
        [0.5 + q * 0.16, 0.5],
        [0.5 + q * 0.34, 0.42],
        [0.5 + q * 0.4, 0.24],
        [0.5 + q * 0.27, 0.13],
        [0.5 + q * 0.14, 0.23],
        [0.5 + q * 0.21, 0.34],
      ];
      b.trail(curl, 0.12, 0.055, '#0f3a40');
      b.trail(curl, 0.085, 0.03, q < 0 ? '#ffe39a' : '#8ff0c0');
      b.glow(0.5 + q * 0.24, 0.27, 0.2, q < 0 ? '#ffd070' : '#7af0b0', 0.8);
    }
    b.star(0.5, 0.74, 0.17, '#d8ffc8');
  }),

  icon_talisman_stoneskin: painted(['#b08a5c', '#4d4340', '#15131a'], (b) => {
    // Plates of rock close over something warm.
    b.glow(0.5, 0.5, 0.5, '#ffb050', 0.8);
    const [a, c, d, e, f, g, h, k]: Point[] = [
      [0.15, 0.2],
      [0.47, 0.08],
      [0.84, 0.19],
      [0.88, 0.52],
      [0.7, 0.78],
      [0.5, 0.94],
      [0.27, 0.77],
      [0.12, 0.5],
    ];
    const [m, n, o]: Point[] = [
      [0.39, 0.36],
      [0.66, 0.4],
      [0.48, 0.65],
    ];
    b.shape([a, c, d, e, f, g, h, k], '#ffd070', '#ff8a30', true);
    const plates: [Point[], string, string][] = [
      [[a, c, m, k], '#cfc6b6', '#8b8480'],
      [[c, d, n, m], '#b5ada4', '#7b7678'],
      [[d, e, n], '#a19a98', '#67636c'],
      [[e, f, o, n], '#8f8a8c', '#57545f'],
      [[f, g, h, o], '#7d797e', '#494753'],
      [[h, k, m, o], '#a8a19c', '#66626a'],
      [[m, n, o], '#ece4d2', '#a59d94'],
    ];
    for (const [points, top, bottom] of plates) {
      const count = points.length;
      const x = points.reduce((sum, [px]) => sum + px / count, 0);
      const y = points.reduce((sum, [, py]) => sum + py / count, 0);
      const inner = (share: number): Point[] =>
        points.map(([px, py]) => [x + (px - x) * share, y + (py - y) * share]);
      b.shape(inner(0.84), bottom, bottom, true);
      b.shape(
        inner(0.68).map(([px, py]) => [px - 0.006, py - 0.012]),
        top,
        bottom,
        true,
      );
    }
  }),

  icon_talisman_slipstream: painted(['#7fc8e8', '#2c5f9a', '#0e1a3a', 0.6, 0.45], (b) => {
    // Three gusts that roll up at their ends.
    const gust = (y: number, length: number, up: number, width: number, color: string): void => {
      const end = 0.02 + length;
      const line: Point[] = [
        [0.02, y + 0.05],
        [end * 0.5, y - 0.02],
        [end, y],
        [end + 0.11, y - 0.09 * up],
        [end + 0.03, y - 0.18 * up],
        [end - 0.06, y - 0.12 * up],
        [end - 0.01, y - 0.06 * up],
      ];
      b.trail(line, width * 0.6, width * 1.35, '#16305c');
      b.trail(line, width * 0.25, width, color);
    };
    gust(0.36, 0.62, 1, 0.055, '#c8f0ff');
    gust(0.56, 0.78, 1, 0.065, '#ffffff');
    gust(0.7, 0.5, -1, 0.05, '#9fdcf8');
    for (const [x, y] of [
      [0.1, 0.2],
      [0.3, 0.88],
      [0.6, 0.94],
    ]) {
      b.streak(x, y, x + 0.26, y - 0.02, 0.025, '#a8e4ff');
    }
  }),

  icon_talisman_unbind: painted(['#e0b070', '#6a4470', '#1a1230'], (b) => {
    link(b, 0.15, 0.85, -45);
    link(b, 0.85, 0.15, -45);
    link(b, 0.31, 0.69, -45, true);
    link(b, 0.69, 0.31, 135, true);
    b.star(0.5, 0.5, 0.36, '#ffd890');
    b.sparks(0.5, 0.5, 14, 0.42, '#ffc060');
  }),

  icon_talisman_waygate: {
    models: [{ asset: 'door' }],
    camera: { around: 24, above: 8, fit: 0.84 },
    backdrop: ['#5ac0c0', '#2a4a7c', '#101a34'],
    behind: (b) => b.glow(0.5, 0.5, 0.5, '#8af0e0', 0.8),
    front: (b) => {
      b.glow(0.5, 0.52, 0.28, '#fff0b0', 0.55);
      b.sparks(0.5, 0.5, 12, 0.46, '#ffe08a');
    },
  },

  icon_talisman_brand: painted(['#8a3a26', '#3c1c20', '#120a10'], (b) => {
    // A paw burnt into hide.
    const scar = (points: Point[]): void => {
      b.shape(points, '#200c0c');
      const [x, y] = points.reduce(
        ([sx, sy], [px, py]) => [sx + px / points.length, sy + py / points.length],
        [0, 0],
      );
      const inner = (share: number): Point[] =>
        points.map(([px, py]) => [x + (px - x) * share, y + (py - y) * share]);
      b.shape(inner(0.84), '#ff8a30', '#e0461c');
      b.shape(inner(0.52), '#ffe08a', '#ffb648');
    };
    b.arc(0.5, 0.52, 0.41, 0, 360, 0.022, '#e0562a');
    scar(
      place(
        [
          [0, -0.62],
          [0.5, -0.3],
          [0.78, 0.36],
          [0.44, 0.66],
          [0, 0.46],
          [-0.44, 0.66],
          [-0.78, 0.36],
          [-0.5, -0.3],
        ],
        0.5,
        0.64,
        0.25,
      ),
    );
    const toe: Point[] = [
      [0, -1.25],
      [0.42, -0.2],
      [0.4, 0.42],
      [0, 0.62],
      [-0.4, 0.42],
      [-0.42, -0.2],
    ];
    for (const [x, y, angle] of [
      [0.25, 0.47, -30],
      [0.41, 0.33, -10],
      [0.59, 0.33, 10],
      [0.75, 0.47, 30],
    ]) {
      scar(place(toe, x, y, 0.135, angle));
    }
    b.glow(0.5, 0.55, 0.45, '#ff6a28', 0.45);
    b.smoke(0.7, 0.12, 0.14, '#b8a098', 12);
  }),

  icon_common_recall: painted(['#ffd9a0', '#7a5a96', '#1c1a3c', 0.5, 0.42], (b) => {
    // Hills at dusk, and one door that is still lit.
    b.glow(0.5, 0.42, 0.5, '#ffdf9a', 0.8);
    b.shape(
      [
        [-0.2, 1.3],
        [-0.2, 0.62],
        [0.2, 0.56],
        [0.5, 0.68],
        [0.8, 0.55],
        [1.2, 0.62],
        [1.2, 1.3],
      ],
      '#3c3568',
      '#1a1836',
    );
    const arch = (grow: number): Point[] => {
      const points: Point[] = [[0.5 - 0.17 - grow, 0.72 + grow * 0.3]];
      for (let i = 0; i <= 16; i++) {
        const a = Math.PI + (i / 16) * Math.PI;
        points.push([0.5 + Math.cos(a) * (0.17 + grow), 0.36 + Math.sin(a) * (0.19 + grow)]);
      }
      points.push([0.5 + 0.17 + grow, 0.72 + grow * 0.3]);
      return points;
    };
    b.shape(arch(0.075), '#c98a4a', '#6a3f34', true);
    b.shape(arch(0), '#fff6d0', '#ffca68', true);
    // The path of light leads to our feet.
    b.shape(
      [
        [0.34, 0.735],
        [0.66, 0.735],
        [0.86, 1.1],
        [0.14, 1.1],
      ],
      '#ffe09a',
      '#e08a4a',
      true,
    );
    b.glow(0.5, 0.5, 0.36, '#fff0b8', 0.7);
    for (const [x, y] of [
      [0.14, 0.2],
      [0.84, 0.26],
      [0.24, 0.08],
      [0.74, 0.1],
    ]) {
      b.star(x, y, 0.045, '#ffe8b0', 4);
    }
  }),
};
