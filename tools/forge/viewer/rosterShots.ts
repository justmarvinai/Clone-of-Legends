import type { Shot } from './shots.ts';

const YSOLDE: Shot['backdrop'] = ['#d8c8a8', '#6b5358', '#1d1822'];
const KESSRITH: Shot['backdrop'] = ['#e07a34', '#4a2a44', '#120e1c'];
const VESPERA: Shot['backdrop'] = ['#e8dcff', '#7a54c4', '#1e1440'];
const OONA: Shot['backdrop'] = ['#ffd9a0', '#c0566a', '#351c3e'];

/** Portraits and icons of Ysolde, Kessrith, Vespera and Oona. */
export const rosterShots: Record<string, Shot> = {
  portrait_ysolde: {
    models: [{ asset: 'ysolde', clip: 'ready', at: 0.2 }],
    camera: { target: 'chest', offset: [0.04, 0.4, 0], around: 30, above: 3, far: 3.1 },
    backdrop: ['#efe0bc', '#96696a', '#262030', 0.5, 0.42],
    behind: (b) => b.glow(0.5, 0.42, 0.5, '#ffe0a0', 0.5),
  },
  icon_ysolde_ledger: {
    models: [{ asset: 'ysolde', clip: 'castW', at: 0.05 }],
    camera: { target: 'book', offset: [0, 0, 0], around: 8, above: 8, far: 1.9 },
    backdrop: YSOLDE,
    front: (b) => {
      for (const x of [0.7, 0.78, 0.86]) b.streak(x, 0.16, x - 0.02, 0.36, 0.035, '#ff6a58', 0.5);
      b.streak(0.64, 0.33, 0.93, 0.19, 0.035, '#ff6a58', 0.5);
    },
  },
  icon_ysolde_itemize: {
    models: [{ asset: 'ysolde', clip: 'castQ', at: 0.32 }],
    camera: { target: 'chest', offset: [0.75, -0.1, 0], around: 60, above: 10, far: 5 },
    backdrop: YSOLDE,
    front: (b) => {
      b.streak(0.62, 0.44, 0.03, 0.56, 0.05, '#f0f6ff', 0.75);
      b.star(0.09, 0.55, 0.17, '#dfeaff');
    },
  },
  icon_ysolde_escrow: {
    models: [{ asset: 'ysolde', clip: 'castW', at: 0.3 }],
    camera: { target: 'chest', offset: [0.1, 0, 0], around: 24, above: 8, far: 3.6 },
    backdrop: YSOLDE,
    behind: (b) => b.arc(0.5, 0.5, 0.4, 0, 360, 0.03, '#ffd27a'),
    front: (b) => {
      b.arc(0.5, 0.5, 0.4, 20, 160, 0.03, '#ffd27a');
      b.sparks(0.5, 0.5, 9, 0.42, '#ffe2a0');
    },
  },
  icon_ysolde_interest: {
    models: [{ asset: 'ysolde', clip: 'attack1', at: 0.42 }],
    camera: { target: 'muzzle', offset: [-1.35, 0.02, 0], around: 52, above: 10, far: 2.6 },
    backdrop: YSOLDE,
    front: (b) => {
      b.streak(0.9, 0.3, 0.12, 0.38, 0.045, '#ffcf6a', 0.7);
      b.streak(0.9, 0.62, 0.12, 0.54, 0.06, '#ffcf6a', 0.7);
      b.star(0.14, 0.46, 0.2, '#ffb84a');
    },
  },
  icon_ysolde_foreclosure: {
    models: [{ asset: 'ysolde', clip: 'castR', at: 0.4 }],
    camera: { target: 'chest', offset: [0.3, 0.1, 0], around: 20, above: 2, far: 3.7 },
    backdrop: ['#ffc8a0', '#b03434', '#2a0f1c'],
    behind: (b) => {
      b.arc(0.5, 0.46, 0.34, 0, 360, 0.035, '#ff7a5a');
      b.arc(0.5, 0.46, 0.42, 0, 360, 0.015, '#ff7a5a');
    },
  },
  portrait_kessrith: {
    models: [{ asset: 'kessrith', clip: 'ready', at: 0.1 }],
    camera: { target: 'muzzle', offset: [-0.42, 0.0, 0], around: 34, above: 6, far: 3.6 },
    backdrop: ['#ffb060', '#6a3458', '#171224', 0.5, 0.45],
    light: [-0.5, 0.5, 0.75],
    behind: (b) => b.glow(0.5, 0.5, 0.5, '#ff9a4a', 0.7),
  },
  icon_kessrith_guttering: {
    models: [{ asset: 'kessrith', clip: 'idle' }],
    camera: { target: 'lamp', around: 84, above: 4, far: 2.6 },
    backdrop: KESSRITH,
    front: (b) => {
      b.glow(0.5, 0.5, 0.3, '#ff8a30', 0.7);
      b.star(0.5, 0.5, 0.16, '#ffc060');
    },
  },
  icon_kessrith_lunge: {
    models: [{ asset: 'kessrith', clip: 'castQ', at: 0.42 }],
    camera: { target: 'chest', offset: [0.5, 0.1, 0], around: 58, above: 6, far: 6.4 },
    backdrop: KESSRITH,
    front: (b) => {
      for (const y of [0.34, 0.52, 0.7]) b.streak(0.98, y - 0.06, 0.66, y, 0.035, '#ff9a4a', 0.75);
    },
  },
  icon_kessrith_snuff: {
    models: [{ asset: 'kessrith', clip: 'snuffed', at: 0.2 }],
    camera: { target: 'muzzle', offset: [-0.5, 0.05, 0], around: 28, above: 6, far: 4.4 },
    backdrop: ['#6a78b8', '#2c2c5c', '#0c0b1a'],
    dusk: true,
    behind: (b) => b.smoke(0.55, 0.3, 0.32, '#8a90c0', 34),
    front: (b) => {
      b.smoke(0.2, 0.92, 0.24, '#3a3c6a', 18);
      b.smoke(0.82, 0.9, 0.24, '#3a3c6a', 18);
    },
  },
  icon_kessrith_worry: {
    models: [{ asset: 'kessrith', clip: 'castE', at: 0.3 }],
    camera: { target: 'muzzle', offset: [-0.2, -0.05, 0], around: 66, above: 4, far: 2.7 },
    backdrop: ['#ff9a5a', '#8a2a34', '#1c0c18'],
    front: (b) => {
      b.arc(0.24, 0.5, 0.2, 110, 250, 0.03, '#ffd8b0');
      b.arc(0.18, 0.5, 0.2, 120, 240, 0.02, '#ffd8b0');
    },
  },
  icon_kessrith_lights_out: {
    models: [{ asset: 'kessrith', clip: 'castR', at: 0.4 }],
    camera: { target: 'lamp', offset: [0.35, 0.3, 0], around: 74, above: 2, far: 6.6 },
    backdrop: ['#3a3478', '#191640', '#07060f'],
    dusk: true,
    behind: (b) => {
      b.arc(0.5, 0.5, 0.4, 0, 360, 0.03, '#8a78ff');
      b.arc(0.5, 0.5, 0.3, 0, 360, 0.012, '#8a78ff');
    },
    front: (b) => b.sparks(0.5, 0.55, 12, 0.44, '#ff9a4a'),
  },
  portrait_vespera: {
    models: [{ asset: 'vespera', clip: 'ready', at: 0.1 }],
    camera: { target: 'chest', offset: [0, 0.24, 0], around: 26, above: 4, far: 2.9 },
    backdrop: ['#f4e8ff', '#9a78dc', '#251a4c', 0.5, 0.42],
    behind: (b) => b.glow(0.5, 0.42, 0.5, '#d8b8ff', 0.5),
  },
  icon_vespera_annotated: {
    models: [{ asset: 'vespera', clip: 'idle' }],
    camera: { target: 'bottle', offset: [0, 0.02, 0], around: -78, above: 4, far: 1.5 },
    backdrop: VESPERA,
    front: (b) => {
      for (const [x, y, r] of [
        [0.2, 0.24, 0.06],
        [0.38, 0.17, 0.07],
        [0.58, 0.17, 0.09],
      ]) {
        b.glow(x, y, r * 1.9, '#b98aff', 0.9);
        b.star(x, y, r, '#e8d8ff', 4);
      }
    },
  },
  icon_vespera_stroke: {
    models: [{ asset: 'vespera', clip: 'castQ', at: 0.36 }],
    camera: { target: 'muzzle', offset: [-0.75, 0.05, 0], around: 48, above: 8, far: 4 },
    backdrop: VESPERA,
    front: (b) => {
      b.trail(
        [
          [0.98, 0.3],
          [0.7, 0.62],
          [0.38, 0.56],
          [0.03, 0.42],
        ],
        0.01,
        0.1,
        '#5a34c8',
      );
      b.star(0.1, 0.44, 0.16, '#d0b0ff');
    },
  },
  icon_vespera_full_stop: {
    models: [{ asset: 'vespera', clip: 'castW', at: 0.36 }],
    camera: { target: 'chest', offset: [0.25, -0.05, 0], around: 30, above: -6, far: 4.4 },
    backdrop: VESPERA,
    front: (b) => {
      b.streak(0.3, 0.02, 0.24, 0.58, 0.09, '#a070ff', 0.8);
      b.glow(0.24, 0.66, 0.26, '#7a48ff', 0.9);
      b.star(0.24, 0.66, 0.2, '#f0e4ff', 6);
      b.arc(0.24, 0.66, 0.2, 0, 360, 0.02, '#d8c0ff');
    },
  },
  icon_vespera_strikethrough: {
    models: [{ asset: 'vespera', clip: 'castE', at: 0.45 }],
    camera: { target: 'chest', offset: [0.1, -0.2, 0], around: 64, above: 8, far: 5.6 },
    backdrop: VESPERA,
    front: (b) => {
      b.streak(0.99, 0.76, 0.02, 0.6, 0.09, '#8a5aff', 0.85);
      b.streak(0.96, 0.68, 0.1, 0.55, 0.03, '#f0e4ff', 0.8);
    },
  },
  icon_vespera_final_draft: {
    models: [{ asset: 'vespera', clip: 'castR', at: 0.45 }],
    camera: { target: 'chest', offset: [0.15, 0, 0], around: 22, above: -4, far: 4.6 },
    backdrop: ['#fff4d0', '#b06ae0', '#241048'],
    behind: (b) => {
      for (const y of [0.24, 0.42, 0.6]) b.streak(0.98, y, 0.02, y - 0.05, 0.05, '#e0c0ff', 0.5);
      b.glow(0.5, 0.42, 0.4, '#fff0c0', 0.6);
    },
  },
  portrait_oona: {
    models: [{ asset: 'oona', clip: 'ready', at: 0.1 }],
    camera: { target: 'chest', offset: [0.08, 0.2, 0], around: 24, above: 4, far: 2.7 },
    backdrop: ['#ffe2a8', '#d87a6a', '#3a2048', 0.5, 0.42],
    behind: (b) => b.glow(0.5, 0.42, 0.5, '#ffc870', 0.6),
  },
  icon_oona_warm_glow: {
    models: [{ asset: 'oona', clip: 'idle' }],
    camera: { target: 'pack', offset: [0, 0.3, 0], around: 140, above: 10, far: 3 },
    backdrop: OONA,
    behind: (b) => b.glow(0.5, 0.45, 0.5, '#ffc060', 0.7),
    front: (b) => b.glow(0.5, 0.3, 0.3, '#ffb050', 0.4),
  },
  icon_oona_flicker: {
    models: [{ asset: 'oona', clip: 'castQ', at: 0.36 }],
    camera: { target: 'muzzle', offset: [0.1, 0, 0], around: 60, above: 6, far: 2.3 },
    backdrop: OONA,
    front: (b) => {
      b.trail(
        [
          [0.5, 0.5],
          [0.3, 0.3],
          [0.16, 0.42],
          [0.08, 0.24],
        ],
        0.006,
        0.05,
        '#ffd080',
      );
      b.star(0.1, 0.24, 0.16, '#ffb850');
      b.glow(0.5, 0.52, 0.24, '#ffb850', 0.7);
    },
  },
  icon_oona_light_the_way: {
    models: [
      { asset: 'oona_lamp', position: [0, 0, 0] },
      { asset: 'oona_lamp', position: [-2.6, 0, 1.5], turn: 40 },
    ],
    camera: { offset: [-1.1, 1.2, 0.75], around: 15, above: 6, far: 7.6 },
    backdrop: OONA,
    dusk: true,
    front: (b) => {
      b.glow(0.67, 0.28, 0.24, '#ffc060', 0.7);
      b.glow(0.41, 0.25, 0.15, '#ffc060', 0.6);
      b.streak(0.67, 0.28, 0.41, 0.25, 0.03, '#ffd890', 0.5);
    },
  },
  icon_oona_cup_the_flame: {
    models: [{ asset: 'oona', clip: 'castE', at: 0.35 }],
    camera: { target: 'chest', offset: [0.16, 0.12, 0], around: 14, above: 4, far: 2.7 },
    backdrop: OONA,
    front: (b) => {
      b.arc(0.5, 0.5, 0.39, 0, 360, 0.03, '#ffe0a0');
      b.glow(0.5, 0.66, 0.24, '#ffb850', 0.8);
      b.star(0.5, 0.66, 0.13, '#fff0c0', 6);
    },
  },
  icon_oona_festival_night: {
    models: [{ asset: 'oona', clip: 'castR', at: 0.45 }],
    camera: { target: 'chest', offset: [0.1, 0.45, 0], around: 26, above: 0, far: 5.4 },
    backdrop: ['#8a4a9a', '#3a2268', '#120a28'],
    behind: (b) => {
      b.star(0.2, 0.2, 0.17, '#ff7a9a', 12);
      b.star(0.8, 0.26, 0.2, '#ffc050', 12);
      b.sparks(0.2, 0.2, 14, 0.2, '#ff9ab0');
      b.sparks(0.8, 0.26, 16, 0.24, '#ffd880');
    },
    front: (b) => b.glow(0.5, 0.5, 0.4, '#ffb050', 0.4),
  },
};
