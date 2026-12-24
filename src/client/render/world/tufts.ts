import { BufferAttribute, BufferGeometry, Color } from 'three';

type Corner = readonly [number, number, number];

const same = (a: Corner, b: Corner) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6;

/** Blades thinner or shorter than this bend in two steps, nobody sees more. */
const THIN = 0.055;
const SHORT = 0.7;

/** Collects triangles with a colour per corner. */
class Shape {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];

  quad(corners: readonly Corner[], low: Color, high: Color): void {
    const [a, b, c, d] = corners;
    // A side without length, like the tip of a blade, needs only one triangle.
    if (!same(a, b)) this.triangle([a, b, c], [low, low, high]);
    if (!same(c, d)) this.triangle([a, c, d], [low, high, high]);
  }

  private triangle(corners: readonly Corner[], colors: readonly Color[]): void {
    corners.forEach((corner, i) => {
      this.positions.push(...corner);
      this.colors.push(colors[i].r, colors[i].g, colors[i].b);
    });
  }

  /** A blade that starts at (x, z), leans by `lean` toward `angle` and ends in a tip. */
  blade(
    x: number,
    z: number,
    height: number,
    width: number,
    lean: number,
    angle: number,
    low: Color,
    high: Color,
  ): void {
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);
    const steps = width < THIN || height < SHORT ? 2 : 3;
    const at = (t: number, side: number): Corner => {
      const w = width * 0.5 * (1 - t * t) * side;
      const out = lean * t * t;
      return [x + dirX * out - dirZ * w, height * t * (1 - lean * 0.12 * t), z + dirZ * out + dirX * w];
    };
    for (let i = 0; i < steps; i++) {
      const from = i / steps;
      const to = (i + 1) / steps;
      this.quad(
        [at(from, -1), at(from, 1), at(to, 1), at(to, -1)],
        low.clone().lerp(high, from),
        low.clone().lerp(high, to),
      );
    }
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3));
    // Lit like the ground they grow from, otherwise single blades turn dark.
    const normals = new Float32Array(this.positions.length);
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
    geometry.setAttribute('normal', new BufferAttribute(normals, 3));
    return geometry;
  }
}

export function grassTuft(): BufferGeometry {
  const shape = new Shape();
  const low = new Color('#484c25');
  const high = new Color('#938a45');
  for (let i = 0; i < 8; i++) {
    const angle = i * 2.4;
    const far = 0.05 + 0.13 * ((i * 0.37) % 1);
    shape.blade(
      Math.cos(angle) * far,
      Math.sin(angle) * far,
      0.34 + 0.24 * ((i * 0.61) % 1),
      0.075,
      0.14 + 0.16 * ((i * 0.29) % 1),
      angle + 0.4,
      low,
      high,
    );
  }
  return shape.build();
}

export function wheatTuft(): BufferGeometry {
  const shape = new Shape();
  const low = new Color('#7d6a32');
  const high = new Color('#a8843c');
  const ear = new Color('#b98f44');
  const beard = new Color('#cfae6a');
  for (let i = 0; i < 6; i++) {
    const angle = i * 2.4;
    const x = Math.cos(angle) * 0.17 * ((i * 0.53) % 1);
    const z = Math.sin(angle) * 0.17 * ((i * 0.53) % 1);
    const height = 0.72 + 0.22 * ((i * 0.41) % 1);
    const lean = 0.16 + 0.1 * ((i * 0.31) % 1);
    shape.blade(x, z, height, 0.035, lean, angle, low, high);
    const topX = x + Math.cos(angle) * lean * 0.86;
    const topZ = z + Math.sin(angle) * lean * 0.86;
    for (const turn of [0, Math.PI / 2]) {
      const sideX = Math.cos(angle + turn) * 0.045;
      const sideZ = Math.sin(angle + turn) * 0.045;
      shape.quad(
        [
          [topX - sideX, height * 0.86, topZ - sideZ],
          [topX + sideX, height * 0.86, topZ + sideZ],
          [topX + sideX * 0.4 + Math.cos(angle) * 0.06, height + 0.16, topZ + sideZ * 0.4],
          [topX - sideX * 0.4 + Math.cos(angle) * 0.06, height + 0.16, topZ - sideZ * 0.4],
        ],
        ear,
        beard,
      );
    }
  }
  return shape.build();
}

export function heatherTuft(): BufferGeometry {
  const shape = new Shape();
  const low = new Color('#45503a');
  const high = new Color('#7a6f86');
  const bloom = new Color('#a56fc0');
  const tip = new Color('#d9a6e0');
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4;
    const far = 0.2 * Math.sqrt(i / 9);
    const x = Math.cos(angle) * far;
    const z = Math.sin(angle) * far;
    const height = 0.3 + 0.16 * ((i * 0.41) % 1);
    shape.blade(x, z, height * 0.8, 0.05, 0.1, angle, low, high);
    const topX = x + Math.cos(angle) * 0.07;
    const topZ = z + Math.sin(angle) * 0.07;
    for (const turn of [0, 1.1, 2.2]) {
      const sideX = Math.cos(turn + i) * 0.055;
      const sideZ = Math.sin(turn + i) * 0.055;
      shape.quad(
        [
          [topX - sideX, height * 0.55, topZ - sideZ],
          [topX + sideX, height * 0.55, topZ + sideZ],
          [topX + sideX * 0.3, height + 0.1, topZ + sideZ * 0.3],
          [topX - sideX * 0.3, height + 0.1, topZ - sideZ * 0.3],
        ],
        bloom,
        tip,
      );
    }
  }
  return shape.build();
}

export function flowerTuft(petal: string, heart: string): BufferGeometry {
  const shape = new Shape();
  const green = new Color('#5d6a35');
  const leaf = new Color('#87934a');
  const outer = new Color(petal);
  const inner = new Color(heart);
  for (let i = 0; i < 4; i++) {
    const angle = i * 2.4 + 0.5;
    const x = Math.cos(angle) * 0.13 * (0.3 + i * 0.25);
    const z = Math.sin(angle) * 0.13 * (0.3 + i * 0.25);
    const height = 0.26 + 0.12 * ((i * 0.61) % 1);
    shape.blade(x, z, height, 0.035, 0.05, angle, green, leaf);
    shape.blade(x, z, height * 0.6, 0.08, 0.18, angle + 2, green, leaf);
    const topX = x + Math.cos(angle) * 0.045;
    const topZ = z + Math.sin(angle) * 0.045;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const b = a + 0.55;
      const c = a - 0.55;
      shape.quad(
        [
          [topX, height, topZ],
          [topX, height, topZ],
          [topX + Math.cos(b) * 0.075, height + 0.02, topZ + Math.sin(b) * 0.075],
          [topX + Math.cos(c) * 0.075, height + 0.02, topZ + Math.sin(c) * 0.075],
        ],
        inner,
        outer,
      );
    }
  }
  return shape.build();
}

/** Tall reeds of the brush. High enough to hide a champion up to the shoulders. */
export function reedTuft(): BufferGeometry {
  const shape = new Shape();
  const low = new Color('#3f4a24');
  const high = new Color('#97a04c');
  const plume = new Color('#a98a4c');
  const tip = new Color('#cdb274');
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4;
    const far = 0.24 * Math.sqrt((i + 0.5) / 9);
    const x = Math.cos(angle) * far;
    const z = Math.sin(angle) * far;
    const height = 1.15 + 0.5 * ((i * 0.41) % 1);
    const lean = 0.2 + 0.28 * ((i * 0.31) % 1);
    shape.blade(x, z, height, 0.12, lean, angle + 0.3, low, high);
    if (i % 3 !== 0) continue;
    const topX = x + Math.cos(angle) * 0.1;
    const topZ = z + Math.sin(angle) * 0.1;
    shape.blade(x, z, height + 0.12, 0.03, 0.1, angle, low, high);
    for (const turn of [0, Math.PI / 2]) {
      const sideX = Math.cos(angle + turn) * 0.055;
      const sideZ = Math.sin(angle + turn) * 0.055;
      shape.quad(
        [
          [topX - sideX, height * 0.92, topZ - sideZ],
          [topX + sideX, height * 0.92, topZ + sideZ],
          [topX + sideX * 0.25, height + 0.36, topZ + sideZ * 0.25],
          [topX - sideX * 0.25, height + 0.36, topZ - sideZ * 0.25],
        ],
        plume,
        tip,
      );
    }
  }
  return shape.build();
}
