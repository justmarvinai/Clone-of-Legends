import type { Shot } from '../shots.ts';

const GRAVE: Shot['backdrop'] = ['#8fd8b4', '#2f5a5c', '#10181f'];

export const dunmarrowShots: Record<string, Shot> = {
  portrait_dunmarrow: {
    models: [{ asset: 'dunmarrow', clip: 'ready', at: 0.1 }],
    camera: { target: 'head', offset: [0.12, 0.16, -0.1], around: 24, above: 0, far: 3.7 },
    backdrop: ['#bfe8c8', '#4a7a74', '#17202a', 0.5, 0.42],
    behind: (b) => b.glow(0.5, 0.42, 0.5, '#a0ffd0', 0.45),
  },
  icon_dunmarrow_barrows: {
    models: [{ asset: 'dunmarrow_barrow' }],
    camera: { offset: [0, 0.5, 0], around: 24, above: 16, far: 5, fit: 0.9 },
    backdrop: GRAVE,
    dusk: true,
    front: (b) => {
      b.glow(0.56, 0.6, 0.3, '#5affc0', 0.75);
      b.sparks(0.5, 0.3, 9, 0.36, '#a0ffd8');
    },
  },
  icon_dunmarrow_rake: {
    models: [{ asset: 'dunmarrow', clip: 'castQ', at: 0.3 }],
    camera: { target: 'muzzle', offset: [-0.55, 0.12, 0], around: 42, above: 12, far: 4.2 },
    backdrop: GRAVE,
    front: (b) => {
      for (const y of [0.56, 0.68, 0.8]) b.streak(0.02, y + 0.1, 0.55, y - 0.02, 0.04, '#7affc8', 0.75);
    },
  },
  icon_dunmarrow_muster: {
    models: [
      { asset: 'footman', position: [0.4, 0, 0.42] },
      { asset: 'footman', position: [0, 0, -0.4] },
      { asset: 'footman', position: [-1.1, 0, 0.42] },
      { asset: 'footman', position: [-1.5, 0, -0.45] },
    ],
    camera: { offset: [-0.2, 1.1, 0], around: 32, above: 10, far: 5.4 },
    backdrop: GRAVE,
    front: (b) => b.glow(0.5, 0.95, 0.4, '#5affc0', 0.6),
  },
  icon_dunmarrow_grave_goods: {
    models: [{ asset: 'dunmarrow', clip: 'castE', at: 0.42 }],
    camera: { target: 'chest', offset: [0.1, 0.2, 0], around: 18, above: 6, far: 4.6 },
    backdrop: ['#ffe2a0', '#7a7040', '#1c2020'],
    behind: (b) => b.arc(0.5, 0.5, 0.41, 0, 360, 0.03, '#ffd27a'),
    front: (b) => {
      b.arc(0.5, 0.5, 0.41, 20, 160, 0.03, '#ffd27a');
      b.sparks(0.5, 0.6, 14, 0.42, '#ffe2a0');
    },
  },
  icon_dunmarrow_funeral: {
    models: Array.from({ length: 11 }, (_, i) => {
      const angle = (i / 11) * Math.PI * 2 + 0.2;
      return {
        asset: 'tomb',
        position: [Math.cos(angle) * 2.5, 0, -Math.sin(angle) * 2.5] as [number, number, number],
        turn: (angle * 180) / Math.PI + 180,
      };
    }),
    camera: { offset: [0, 1, 0], around: 90, above: 34, far: 12, fit: 0.95 },
    backdrop: ['#5affc0', '#1f5a5c', '#0a1016'],
    dusk: true,
    behind: (b) => b.glow(0.5, 0.55, 0.4, '#5affc0', 0.9),
    front: (b) => b.star(0.5, 0.5, 0.2, '#b0ffe0'),
  },
};
