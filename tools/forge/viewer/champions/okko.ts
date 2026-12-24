import type { Shot } from '../shots.ts';

const FORGE: Shot['backdrop'] = ['#ffd8a0', '#3f7a86', '#182636'];

export const okkoShots: Record<string, Shot> = {
  portrait_okko: {
    models: [{ asset: 'okko', clip: 'ready', at: 0.1 }],
    camera: { target: 'head', offset: [-0.02, -0.02, -0.1], around: 24, above: 2, far: 3.2 },
    backdrop: ['#ffe4b8', '#5a98a0', '#20303f', 0.5, 0.42],
    behind: (b) => b.glow(0.5, 0.42, 0.5, '#ffd090', 0.45),
  },
  icon_okko_full_steam: {
    models: [{ asset: 'okko', clip: 'victory', at: 0.2 }],
    camera: { target: 'gauge', offset: [0, 0.3, 0], around: 128, above: 8, far: 3 },
    backdrop: FORGE,
    behind: (b) => b.smoke(0.42, 0.12, 0.34, '#f4f0ea', 46),
    front: (b) => b.smoke(0.7, 0.06, 0.2, '#ffffff', 16),
  },
  icon_okko_hot_rivets: {
    models: [{ asset: 'okko', clip: 'castQ', at: 0.42 }],
    camera: { target: 'muzzle', offset: [-0.35, 0, 0], around: 58, above: 8, far: 2.6 },
    backdrop: FORGE,
    front: (b) => {
      b.glow(0.24, 0.5, 0.3, '#ff7a20', 0.95);
      b.star(0.22, 0.5, 0.22, '#ffd080', 6);
      b.sparks(0.24, 0.5, 14, 0.3, '#ffb050');
    },
  },
  icon_okko_bulkhead: {
    models: [{ asset: 'bulkhead' }],
    camera: { offset: [0, 1.2, 0], around: 26, above: 8, far: 9, fit: 0.92 },
    backdrop: FORGE,
    front: (b) => {
      b.glow(0.5, 0.45, 0.24, '#ffb040', 0.6);
      b.streak(0.02, 0.24, 0.3, 0.4, 0.05, '#c8e0ff', 0.8);
      b.star(0.3, 0.4, 0.12, '#ffffff');
    },
  },
  icon_okko_vent: {
    models: [{ asset: 'okko', clip: 'castE', at: 0.35 }],
    camera: { target: 'chest', offset: [-0.05, 0, 0], around: 30, above: 10, far: 4.6 },
    backdrop: FORGE,
    behind: (b) => b.smoke(0.5, 0.5, 0.48, '#e8eef0', 60),
    front: (b) => {
      b.arc(0.5, 0.5, 0.42, 0, 360, 0.03, '#fff4e0');
      b.smoke(0.14, 0.78, 0.2, '#ffffff', 22);
      b.smoke(0.86, 0.8, 0.2, '#ffffff', 22);
    },
  },
  icon_okko_launch_day: {
    models: [{ asset: 'okko', clip: 'launch', at: 0.2 }],
    camera: { target: 'muzzle', offset: [-0.6, 0.05, 0], around: 28, above: 0, far: 4 },
    backdrop: ['#ffe0a0', '#d85a2a', '#2a1624'],
    behind: (b) => b.smoke(0.72, 0.2, 0.3, '#ffe8d8', 34),
    front: (b) => {
      b.glow(0.3, 0.56, 0.34, '#ff6a18', 1);
      b.star(0.29, 0.56, 0.3, '#ffe0a0', 8);
      b.sparks(0.3, 0.56, 20, 0.4, '#ffc060');
    },
  },
};
