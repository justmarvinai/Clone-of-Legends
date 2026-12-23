import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
} from 'three';
import type { MapDef } from '../../../sim/core/mapdef.ts';
import { pointInPolygon } from '../../../sim/core/math.ts';
import { useWorldLight } from '../light/world.ts';
import { MARGIN } from './field.ts';
import { noise, type Splat } from './splat.ts';

/** Shared clock for everything that moves in the wind. */
export const windTime = { value: 0 };

/** Side of the squares that are drawn or skipped as a whole. */
const CHUNK = 22;

/** Collects triangles with a colour per corner. */
class Shape {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];

  quad(corners: readonly (readonly [number, number, number])[], low: Color, high: Color): void {
    const [a, b, c, d] = corners;
    for (const [corner, color] of [
      [a, low],
      [b, low],
      [c, high],
      [a, low],
      [c, high],
      [d, high],
    ] as const) {
      this.positions.push(...corner);
      this.colors.push(color.r, color.g, color.b);
    }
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
    const steps = 3;
    const at = (t: number, side: number): [number, number, number] => {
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

function grassTuft(): BufferGeometry {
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

function wheatTuft(): BufferGeometry {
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

function heatherTuft(): BufferGeometry {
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

function flowerTuft(petal: string, heart: string): BufferGeometry {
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

function plantMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = windTime;
    useWorldLight(shader, { tone: true, fog: true });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vec2 root = instanceMatrix[3].xz;
        // Gusts roll over the land in long waves, single plants tremble on their own.
        float gust = sin(uWind * 1.3 + root.x * 0.16 + root.y * 0.11) * 0.5 + 0.5;
        float sway = sin(uWind * 3.1 + root.x * 1.7 + root.y * 2.3) * 0.05 + gust * gust * 0.2;
        transformed.xz += vec2(sway, sway * 0.35) * position.y * position.y * 1.6;`,
      );
    // Both sides of a blade look at the sky.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;',
    );
  };
  return material;
}

interface Kind {
  geometry: BufferGeometry;
  /** Plants per square unit where the wish is 1. */
  density: number;
  size: readonly [number, number];
  /** How much this kind wants to grow at a spot, 0 to 1. */
  wish: (x: number, y: number) => number;
}

const between = (low: number, high: number, value: number) =>
  Math.min(1, Math.max(0, (value - low) / (high - low)));

/** Everything that grows. Built in squares, so that only the visible part of the map costs anything. */
export function createPlants(map: MapDef, splat: Splat, density: number): Group {
  const group = new Group();
  if (density <= 0) return group;
  const day = (x: number, y: number) => between(5, -5, x + (noise(y * 0.2, 4) - 0.5) * 8);
  const clump = (x: number, y: number, scale: number, seed: number) =>
    noise(x * scale + seed, y * scale - seed);
  const field = (x: number, y: number) =>
    between(8, 11.5, Math.abs(y)) * between(0.5, 0.62, clump(x, y, 0.1, 3));
  const kinds: Kind[] = [
    {
      geometry: grassTuft(),
      density: 1.15,
      size: [0.75, 1.35],
      wish: (x, y) => 0.1 + 0.9 * between(0.42, 0.7, clump(x, y, 0.23, 11)),
    },
    {
      geometry: wheatTuft(),
      density: 3.2,
      size: [0.85, 1.2],
      wish: (x, y) => day(x, y) * field(x, y),
    },
    {
      geometry: heatherTuft(),
      density: 2.4,
      size: [0.85, 1.5],
      wish: (x, y) => (1 - day(x, y)) * field(x, y),
    },
    {
      geometry: flowerTuft('#efe6cf', '#e8b04a'),
      density: 0.3,
      size: [0.9, 1.3],
      wish: (x, y) => day(x, y) * between(0.55, 0.7, clump(x, y, 0.3, 27)),
    },
    {
      geometry: flowerTuft('#9fb4ee', '#f4ecd0'),
      density: 0.3,
      size: [0.9, 1.3],
      wish: (x, y) => (1 - day(x, y)) * between(0.55, 0.7, clump(x, y, 0.3, 33)),
    },
  ];
  const material = plantMaterial();
  const place = new Object3D();
  const color = new Color();
  // A little more than the playable ground, the rest is never close to the camera.
  const reachX = map.width / 2 + MARGIN * 0.35;
  const reachY = map.height / 2 + MARGIN * 0.35;
  let index = 0;
  for (let x0 = -reachX; x0 < reachX; x0 += CHUNK) {
    for (let y0 = -reachY; y0 < reachY; y0 += CHUNK) {
      for (const kind of kinds) {
        const tries = Math.round(CHUNK * CHUNK * kind.density * density);
        const spots: [number, number][] = [];
        for (let i = 0; i < tries; i++) {
          index++;
          // Evenly spread without visible rows.
          const x = x0 + ((index * 0.7548776662) % 1) * CHUNK;
          const y = y0 + ((index * 0.5698402909) % 1) * CHUNK;
          const chance = kind.wish(x, y) * between(0.55, 0.95, splat.meadowAt(x, y));
          if (chance <= (index * 0.6180339887) % 1) continue;
          if (map.obstacles.some(({ points }) => pointInPolygon(x, y, points))) continue;
          spots.push([x, y]);
        }
        if (spots.length === 0) continue;
        const mesh = new InstancedMesh(kind.geometry, material, spots.length);
        spots.forEach(([x, y], i) => {
          const random = (x * 7.13 + y * 3.71) % 1;
          place.position.set(x, 0, -y);
          place.rotation.y = i * 2.4;
          place.scale.setScalar(kind.size[0] + (kind.size[1] - kind.size[0]) * Math.abs(random));
          place.updateMatrix();
          mesh.setMatrixAt(i, place.matrix);
          mesh.setColorAt(i, color.setScalar(0.8 + 0.4 * noise(x * 0.4, y * 0.4)));
        });
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }
  }
  return group;
}
