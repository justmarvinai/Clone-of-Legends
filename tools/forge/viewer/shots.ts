import type { Brush } from './brush.ts';

export interface Shot {
  models: {
    asset: string;
    clip?: string;
    /** Share of the clip. */
    at?: number;
    position?: [number, number, number];
    turn?: number;
    scale?: number;
    /** Degrees over its side, so that the lower face is seen. */
    tip?: number;
  }[];
  camera: {
    /** Named spot of the first model to look at. `offset` is added in world axes: forward, up, right. */
    target?: string;
    offset?: [number, number, number];
    /** Degrees around the figure: 0 looks into its face, 90 at its left side. */
    around: number;
    above: number;
    far?: number;
    /** Instead of `target` and `far`: moves until the models fill this share of the picture. */
    fit?: number;
    roll?: number;
  };
  /** Colours from the middle to the rim, then the middle itself. */
  backdrop: [string, string, string, number?, number?];
  light?: [number, number, number];
  dusk?: boolean;
  behind?: (brush: Brush) => void;
  front?: (brush: Brush) => void;
}

const JUNO: Shot['backdrop'] = ['#f0b45c', '#4a4f8e', '#1b1c3c'];
const BRANNOCH: Shot['backdrop'] = ['#d9a24a', '#4c5a34', '#161f1a'];

export const shots: Record<string, Shot> = {
  portrait_juno: {
    models: [{ asset: 'juno', clip: 'ready', at: 0.2 }],
    camera: { offset: [0.1, 1.98, -0.02], around: 32, above: 6, far: 2.7 },
    backdrop: ['#ffd58a', '#c5764a', '#2a2450', 0.5, 0.42],
    behind: (b) => b.glow(0.5, 0.4, 0.5, '#ffb04a', 0.6),
  },
  portrait_brannoch: {
    models: [{ asset: 'brannoch', clip: 'idle', at: 0.1 }],
    camera: { offset: [0.1, 1.95, 0.02], around: -28, above: 2, far: 3 },
    light: [-0.55, 0.12, 0.8],
    backdrop: ['#c9d38a', '#5f7a48', '#17251f', 0.5, 0.42],
    behind: (b) => b.glow(0.5, 0.42, 0.5, '#e8d27a', 0.45),
  },
  icon_juno_vigil: {
    models: [{ asset: 'juno', clip: 'idle' }],
    camera: { offset: [0, 2.12, 0], around: 0, above: -2, far: 1.75 },
    backdrop: ['#ffe0a0', '#d07c3c', '#2b2350'],
    behind: (b) => b.glow(0.5, 0.42, 0.5, '#ffb347', 0.8),
  },
  icon_juno_ricochet: {
    models: [{ asset: 'juno', clip: 'castQ', at: 0.3 }],
    camera: { target: 'muzzle', offset: [-0.45, 0.02, 0], around: 62, above: 14, far: 2 },
    backdrop: JUNO,
    front: (b) => {
      b.star(0.27, 0.5, 0.3, '#ff9a3c');
    },
  },
  icon_juno_censer: {
    models: [{ asset: 'juno', clip: 'idle' }],
    camera: { target: 'censer', offset: [0, 0.02, 0], around: 70, above: 8, far: 1.25 },
    backdrop: ['#e8c9a0', '#6b628a', '#1f1c38'],
    behind: (b) => b.smoke(0.5, 0.35, 0.34, '#e8dcd0', 50),
    front: (b) => {
      b.glow(0.5, 0.55, 0.22, '#ff8a3a', 0.8);
      b.smoke(0.6, 0.22, 0.16, '#f4eade', 18);
    },
  },
  icon_juno_recoil: {
    models: [{ asset: 'juno', clip: 'castE', at: 0.35 }],
    camera: { offset: [0.35, 1.25, 0], around: 82, above: 10, far: 6.2 },
    backdrop: JUNO,
    front: (b) => {
      b.star(0.2, 0.52, 0.22, '#ff8a30');
      for (const y of [0.3, 0.46, 0.62, 0.78]) b.streak(0.98, y + 0.02, 0.72, y, 0.03, '#7fb0ff', 0.7);
    },
  },
  icon_juno_canonize: {
    models: [{ asset: 'juno', clip: 'castR', at: 0.55 }],
    camera: { offset: [0.3, 1.6, 0], around: 58, above: 6, far: 4.6 },
    backdrop: ['#fff0b8', '#e08a3a', '#3a2348', 0.52, 0.42],
    behind: (b) => {
      b.arc(0.52, 0.42, 0.33, 0, 360, 0.02, '#ffd98a');
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        b.streak(
          0.52 + Math.cos(a) * 0.36,
          0.42 + Math.sin(a) * 0.36,
          0.52 + Math.cos(a) * 0.5,
          0.42 + Math.sin(a) * 0.5,
          0.03,
          '#ffc860',
          0.2,
        );
      }
    },
  },
  icon_brannoch_toll: {
    models: [{ asset: 'brannoch', clip: 'attack1', at: 0.25 }],
    camera: { target: 'muzzle', offset: [0, 0.06, 0], around: -100, above: 8, far: 2.3 },
    backdrop: BRANNOCH,
    front: (b) => {
      for (const r of [0.33, 0.42]) {
        b.arc(0.5, 0.5, r, -38, 38, 0.02, '#ffd98a');
        b.arc(0.5, 0.5, r, 142, 218, 0.02, '#ffd98a');
      }
    },
  },
  icon_brannoch_gate: {
    models: [{ asset: 'gate' }],
    camera: { offset: [0, 1.15, 0], around: 32, above: 10, far: 9.5 },
    backdrop: BRANNOCH,
    behind: (b) => b.glow(0.5, 0.55, 0.45, '#ffc060', 0.7),
    front: (b) => {
      b.smoke(0.2, 1, 0.2, '#b89a70', 14);
      b.smoke(0.8, 1, 0.2, '#b89a70', 14);
    },
  },
  icon_brannoch_brace: {
    models: [{ asset: 'brannoch', clip: 'castW', at: 0.5 }],
    camera: { offset: [0.3, 1.25, 0], around: 20, above: 8, far: 5 },
    backdrop: BRANNOCH,
    front: (b) => {
      b.star(0.2, 0.26, 0.13, '#ffb04a');
      b.star(0.82, 0.4, 0.1, '#ffb04a');
      b.streak(0.02, 0.1, 0.19, 0.25, 0.03, '#ff9040');
      b.streak(0.98, 0.32, 0.83, 0.39, 0.026, '#ff9040');
    },
  },
  icon_brannoch_charge: {
    models: [{ asset: 'brannoch', clip: 'castE', at: 0.35 }],
    camera: { offset: [0.2, 1.15, 0], around: 62, above: 12, far: 5.6 },
    backdrop: BRANNOCH,
    front: (b) => {
      for (const [y, x] of [
        [0.2, 0.7],
        [0.36, 0.78],
        [0.54, 0.8],
        [0.72, 0.76],
        [0.86, 0.7],
      ]) {
        b.streak(1, y, x, y + 0.01, 0.035, '#ffd98a', 0.75);
      }
      b.smoke(0.8, 0.95, 0.2, '#c9b28a', 16);
    },
  },
  icon_brannoch_vice: {
    models: [
      { asset: 'gate_tall', position: [0, 0, 1.6], turn: 90 + 28 },
      { asset: 'gate_tall', position: [0, 0, -1.6], turn: -90 - 28 },
    ],
    camera: { offset: [0, 1.7, 0], around: 0, above: 14, far: 15 },
    backdrop: ['#ffdf9a', '#8a5a2c', '#1d1712'],
    front: (b) => b.star(0.5, 0.52, 0.2, '#ffb347'),
  },
  icon_talisman_blink: {
    models: [],
    camera: { around: 0, above: 0, far: 5 },
    backdrop: ['#8a6fe0', '#3a3580', '#14122e', 0.62, 0.4],
    front: (b) => {
      b.arc(0.34, 0.66, 0.17, 60, 330, 0.014, '#8f86d8');
      b.streak(0.3, 0.72, 0.64, 0.36, 0.09, '#ffcf70', 0.8);
      b.star(0.66, 0.34, 0.3, '#ffcf70');
      b.sparks(0.66, 0.34, 12, 0.36, '#b9a4ff');
    },
  },
};
