import type { BufferGeometry } from 'three';
import { Color, DoubleSide, Group, InstancedMesh, MeshLambertMaterial, Object3D } from 'three';
import type { MapDef } from '../../../sim/core/mapdef.ts';
import { pointInPolygon } from '../../../sim/core/math.ts';
import { stripDistance } from '../../../sim/core/terrain.ts';
import { useWorldLight } from '../light/world.ts';
import { MARGIN } from './field.ts';
import type { Land } from './land.ts';
import { noise, type Splat } from './splat.ts';
import { flowerTuft, grassTuft, heatherTuft, reedTuft, wheatTuft } from './tufts.ts';
import { windTime } from './wind.ts';

/** Side of the squares that are drawn or skipped as a whole. */
const CHUNK = 16;
/** Plants per square unit of brush. The same on every quality level, because it matters for the game. */
const BRUSH = 3.4;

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
  /** How much this kind wants to grow at a spot, 0 to 1. `depth` is the distance into the rock. */
  wish: (x: number, y: number, depth: number) => number;
}

const between = (low: number, high: number, value: number) =>
  Math.min(1, Math.max(0, (value - low) / (high - low)));

const clump = (x: number, y: number, scale: number, seed: number) =>
  noise(x * scale + seed, y * scale - seed);

function meadowKinds(flat: boolean): Kind[] {
  const day = (x: number, y: number) => between(5, -5, x + (noise(y * 0.2, 4) - 0.5) * 8);
  // Fields grow away from the way: beside the lane on small maps, on top of the rock on the big one.
  const field = (x: number, y: number, depth: number) =>
    (flat ? between(8, 11.5, Math.abs(y)) : between(2.6, 3.6, depth)) *
    between(0.5, 0.62, clump(x, y, 0.1, 3));
  return [
    {
      geometry: grassTuft(),
      density: 1.15,
      size: [0.75, 1.35],
      wish: (x, y) => 0.1 + 0.9 * between(0.42, 0.7, clump(x, y, 0.23, 11)),
    },
    {
      geometry: wheatTuft(),
      density: 2.5,
      size: [0.95, 1.35],
      wish: (x, y, depth) => day(x, y) * field(x, y, depth),
    },
    {
      geometry: heatherTuft(),
      density: 1.9,
      size: [0.95, 1.65],
      wish: (x, y, depth) => (1 - day(x, y)) * field(x, y, depth),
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
}

const place = new Object3D();
const color = new Color();

function plant(
  spots: readonly (readonly [x: number, y: number, height: number])[],
  geometry: BufferGeometry,
  material: MeshLambertMaterial,
  size: readonly [number, number],
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, spots.length);
  spots.forEach(([x, y, height], i) => {
    const random = Math.abs((x * 7.13 + y * 3.71) % 1);
    place.position.set(x, height, -y);
    place.rotation.y = i * 2.4;
    place.scale.setScalar(size[0] + (size[1] - size[0]) * random);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
    mesh.setColorAt(i, color.setScalar(0.8 + 0.4 * noise(x * 0.4, y * 0.4)));
  });
  mesh.receiveShadow = true;
  return mesh;
}

/** Everything that grows. Built in squares, so that only the visible part of the map costs anything. */
export function createPlants(map: MapDef, splat: Splat, land: Land, density: number): Group {
  const group = new Group();
  const material = plantMaterial();
  growBrush(map, land, material, group);
  if (density <= 0) return group;
  const kinds = meadowKinds(!land.hasRock);
  // A little more than the playable ground, the rest is never close to the camera.
  const reachX = map.width / 2 + MARGIN * 0.35;
  const reachY = map.height / 2 + MARGIN * 0.35;
  let index = 0;
  for (let x0 = -reachX; x0 < reachX; x0 += CHUNK) {
    for (let y0 = -reachY; y0 < reachY; y0 += CHUNK) {
      const near = map.obstacles.filter(
        ({ points: [x, y] }) => Math.max(Math.abs(x - x0 - CHUNK / 2), Math.abs(y - y0 - CHUNK / 2)) < CHUNK,
      );
      for (const kind of kinds) {
        const tries = Math.round(CHUNK * CHUNK * kind.density * density);
        const spots: [number, number, number][] = [];
        for (let i = 0; i < tries; i++) {
          index++;
          // Evenly spread without visible rows.
          const x = x0 + ((index * 0.7548776662) % 1) * CHUNK;
          const y = y0 + ((index * 0.5698402909) % 1) * CHUNK;
          const depth = land.terrain.depthAt(x, y);
          // Nothing grows on the steep part, and nobody looks behind the hills.
          if ((depth > -0.2 && depth < 0.7) || (depth > 1.1 && depth < 2) || depth > 14) continue;
          const chance = kind.wish(x, y, depth) * between(0.55, 0.95, splat.meadowAt(x, y));
          if (chance <= (index * 0.6180339887) % 1 || splat.waterAt(x, y) < 0.2) continue;
          if (near.some(({ points }) => pointInPolygon(x, y, points))) continue;
          spots.push([x, y, depth > 0 ? land.heightAt(x, y) - 0.05 : 0]);
        }
        if (spots.length > 0) group.add(plant(spots, kind.geometry, material, kind.size));
      }
    }
  }
  return group;
}

/** Every patch of brush is one thing to draw. Its edge is dense, so its outline is easy to read. */
function growBrush(map: MapDef, land: Land, material: MeshLambertMaterial, group: Group): void {
  if (!map.brush) return;
  const geometry = reedTuft();
  map.brush.forEach((patch, number) => {
    const reach = patch.width / 2;
    const xs = patch.points.filter((_, i) => i % 2 === 0);
    const ys = patch.points.filter((_, i) => i % 2 === 1);
    const [x0, x1] = [Math.min(...xs) - reach, Math.max(...xs) + reach];
    const [y0, y1] = [Math.min(...ys) - reach, Math.max(...ys) + reach];
    const spots: [number, number, number][] = [];
    const tries = Math.round((x1 - x0) * (y1 - y0) * BRUSH);
    for (let i = 0; i < tries; i++) {
      const k = i + number * 977;
      const x = x0 + ((k * 0.7548776662) % 1) * (x1 - x0);
      const y = y0 + ((k * 0.5698402909) % 1) * (y1 - y0);
      if (stripDistance(patch, x, y) > -0.1 || land.terrain.depthAt(x, y) > -0.15) continue;
      spots.push([x, y, 0]);
    }
    const mesh = plant(spots, geometry, material, [0.82, 1.18]);
    mesh.castShadow = true;
    // Half of the reeds are enough for a closed shadow. They stand in a mixed order, so no gap opens.
    mesh.onBeforeShadow = () => {
      mesh.count = Math.ceil(spots.length / 2);
    };
    mesh.onAfterShadow = () => {
      mesh.count = spots.length;
    };
    mesh.name = 'brush';
    group.add(mesh);
  });
}
