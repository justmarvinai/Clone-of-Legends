import type { Shot } from '../shots.ts';

const HILLS: Shot['backdrop'] = ['#ffd6e6', '#6a7a94', '#1c2536'];

export const bastianShots: Record<string, Shot> = {
  portrait_bastian: {
    models: [{ asset: 'bastian', clip: 'idle', at: 0.1 }],
    camera: { target: 'head', offset: [0.02, -0.04, 0.02], around: -24, above: 2, far: 3 },
    backdrop: ['#ffe4ec', '#8a94ac', '#262f42', 0.5, 0.42],
    behind: (b) => b.glow(0.5, 0.42, 0.5, '#ffd0e0', 0.45),
  },
  icon_bastian_flock: {
    models: [
      { asset: 'sheep', position: [0.8, 0, 0.1], turn: 6 },
      { asset: 'sheep', position: [-0.5, 0, 0.75], turn: 22 },
      { asset: 'sheep', position: [-0.5, 0, -0.75], turn: -14 },
    ],
    camera: { offset: [0, 0.55, 0], around: 16, above: 16, far: 5, fit: 1 },
    backdrop: HILLS,
    front: (b) => b.sparks(0.5, 0.4, 8, 0.4, '#ffb0d0'),
  },
  icon_bastian_send_them: {
    models: [
      { asset: 'sheep', turn: 4 },
      { asset: 'sheep', position: [-0.9, 0.12, -0.85], turn: -4 },
    ],
    camera: { offset: [-0.4, 0.5, 0], around: 52, above: 10, far: 5, fit: 0.98 },
    backdrop: HILLS,
    front: (b) => {
      for (const y of [0.3, 0.52, 0.74]) b.streak(0.98, y - 0.02, 0.5, y, 0.04, '#ff9ac4', 0.8);
      b.smoke(0.8, 0.9, 0.2, '#d8cfc8', 20);
    },
  },
  icon_bastian_gather_round: {
    models: [
      { asset: 'bastian', clip: 'castW', at: 0.34 },
      { asset: 'sheep', position: [0.9, 0, 1.0], turn: 30, scale: 0.9 },
      { asset: 'sheep', position: [0.9, 0, -1.0], turn: -30, scale: 0.9 },
    ],
    camera: { target: 'chest', offset: [0.2, -0.45, 0], around: 10, above: 8, far: 6.4 },
    backdrop: HILLS,
    behind: (b) => b.arc(0.5, 0.52, 0.42, 0, 360, 0.03, '#ff9ac4'),
    front: (b) => b.arc(0.5, 0.52, 0.42, 20, 160, 0.03, '#ff9ac4'),
  },
  icon_bastian_crook: {
    models: [{ asset: 'bastian', clip: 'castE', at: 0.3 }],
    camera: { target: 'muzzle', offset: [-0.55, -0.1, 0], around: 54, above: 6, far: 3.8 },
    backdrop: HILLS,
    front: (b) => {
      b.trail(
        [
          [0.96, 0.2],
          [0.6, 0.1],
          [0.2, 0.24],
          [0.1, 0.6],
        ],
        0.01,
        0.08,
        '#ff7ab4',
      );
      b.star(0.12, 0.6, 0.15, '#ffd0e4');
    },
  },
  icon_bastian_stampede: {
    models: Array.from({ length: 11 }, (_, i) => ({
      asset: 'sheep',
      position: [-Math.floor(i / 3) * 1.35 + Math.sin(i * 7) * 0.2, (i % 2) * 0.18, ((i % 3) - 1) * 1.35] as [
        number,
        number,
        number,
      ],
      turn: Math.sin(i * 5) * 10,
      scale: 1.1,
    })),
    camera: { offset: [-0.4, 0.75, 0], around: 22, above: 14, far: 7.4 },
    backdrop: ['#ffb0cc', '#a04a78', '#241630'],
    behind: (b) => b.smoke(0.5, 0.25, 0.4, '#e0c8c8', 40),
    front: (b) => {
      b.smoke(0.16, 0.94, 0.22, '#e8dcd4', 22);
      b.smoke(0.84, 0.94, 0.22, '#e8dcd4', 22);
    },
  },
};
