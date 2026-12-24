import type { Shot } from '../shots.ts';

const STAGE: Shot['backdrop'] = ['#ffe6a0', '#2f9aa0', '#12304a'];

export const nimShots: Record<string, Shot> = {
  portrait_nim: {
    models: [{ asset: 'nim', clip: 'ready', at: 0.1 }],
    camera: { target: 'head', offset: [0.02, 0.02, 0.04], around: 24, above: 2, far: 2.7 },
    backdrop: ['#ffeeb8', '#4ab0b0', '#1a3a58', 0.5, 0.42],
    behind: (b) => b.glow(0.5, 0.42, 0.5, '#ffe090', 0.5),
  },
  icon_nim_both_sides: {
    models: [
      { asset: 'coin', position: [0, 0.06, 0.16], turn: 8 },
      { asset: 'coin', position: [0.2, -0.06, -0.16], turn: -6, tip: 180 },
    ],
    camera: { around: 30, above: 58, far: 2.2, fit: 0.86 },
    backdrop: STAGE,
    front: (b) => {
      b.star(0.72, 0.28, 0.14, '#fff0c0');
      b.arc(0.5, 0.5, 0.44, 200, 320, 0.02, '#ffe0a0');
    },
  },
  icon_nim_toss: {
    models: [{ asset: 'nim', clip: 'castQ', at: 0.42 }],
    camera: { target: 'muzzle', offset: [-0.4, 0.05, 0], around: 44, above: 6, far: 3.5 },
    backdrop: STAGE,
    front: (b) => {
      b.streak(0.66, 0.44, 0.03, 0.62, 0.11, '#ffc850', 0.8);
      b.star(0.1, 0.6, 0.2, '#fff0b8');
    },
  },
  icon_nim_call_it: {
    models: [{ asset: 'coin' }],
    camera: { around: 60, above: 34, far: 1.7, roll: -24, fit: 0.62 },
    backdrop: STAGE,
    behind: (b) => {
      for (const x of [0.3, 0.5, 0.7]) b.streak(x + 0.05, 0.0, x, 0.42, 0.06, '#ffe6a0', 0.8);
    },
    front: (b) => {
      b.arc(0.5, 0.82, 0.3, 200, 340, 0.03, '#fff0c0');
      b.arc(0.5, 0.86, 0.4, 210, 330, 0.02, '#fff0c0');
    },
  },
  icon_nim_sleight: {
    models: [
      { asset: 'nim', clip: 'castE', at: 0.3, position: [0, 0, -0.5] },
      { asset: 'nim', clip: 'ready', at: 0.4, position: [-0.6, 0, 0.65] },
    ],
    camera: { target: 'chest', offset: [-0.2, 0.05, 0.55], around: 12, above: 4, far: 4.8 },
    backdrop: ['#a8e8ff', '#7a5ac0', '#1a1f4a'],
    front: (b) => {
      b.glow(0.72, 0.55, 0.36, '#6ab0ff', 0.55);
      b.sparks(0.5, 0.5, 12, 0.42, '#ffe6a0');
    },
  },
  icon_nim_double_or_nothing: {
    models: [{ asset: 'nim', clip: 'castR', at: 0.4 }],
    camera: { target: 'chest', offset: [0.05, 0.3, 0], around: 16, above: 0, far: 4.2 },
    backdrop: ['#fff0b0', '#e0903a', '#2a2c6a'],
    behind: (b) => {
      b.arc(0.5, 0.42, 0.36, 90, 270, 0.05, '#ffd060');
      b.arc(0.5, 0.42, 0.36, 270, 450, 0.05, '#8ac0ff');
    },
    front: (b) => {
      b.star(0.18, 0.2, 0.14, '#ffd060');
      b.star(0.82, 0.2, 0.14, '#a8d0ff');
    },
  },
};
