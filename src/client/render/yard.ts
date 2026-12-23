import {
  BufferAttribute,
  Color,
  ExtrudeGeometry,
  FrontSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  Shape,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapDef, Obstacle } from '../../sim/core/defs.ts';
import { pointInPolygon } from '../../sim/core/math.ts';
import { NOISE } from './noise.glsl.ts';

/** Shared clock for shaders with motion. */
export const windTime = { value: 0 };

/** Where dawn turns into dusk. The same curve is used for the ground and for the grass colours. */
const SEAM = /* glsl */ `
float duskAt(vec2 p) {
  float line = 3.0 + sin(p.y * 0.11) * 4.0 + (noise(p * 0.35) - 0.5) * 3.0;
  return smoothstep(-5.0, 5.0, p.x - line);
}
`;

function duskAt(x: number, y: number): number {
  const t = Math.min(1, Math.max(0, (x - 3 - Math.sin(-y * 0.11) * 4 + 5) / 10));
  return t * t * (3 - 2 * t);
}

function groundMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vGround;\n${NOISE}\n${SEAM}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        vec2 p = vGround;
        float dusk = duskAt(p);
        float broad = fbm(p * 0.09);
        float patches = fbm(p * 0.35 + 40.0);
        float strokes = fbm(vec2(p.x * 1.1 + patches * 2.0, p.y * 3.1));
        vec3 dawnGrass = mix(vec3(0.44, 0.42, 0.17), vec3(0.62, 0.52, 0.22), strokes);
        vec3 duskGrass = mix(vec3(0.16, 0.25, 0.28), vec3(0.27, 0.35, 0.38), strokes);
        vec3 dawnEarth = mix(vec3(0.60, 0.45, 0.28), vec3(0.72, 0.57, 0.37), strokes);
        vec3 duskEarth = mix(vec3(0.31, 0.29, 0.38), vec3(0.42, 0.39, 0.48), strokes);
        float earth = smoothstep(0.44, 0.56, broad + (patches - 0.5) * 0.35);
        // Trodden paths: from the start to the plaza and around it.
        float track = 1.0 - smoothstep(1.6, 3.4, abs(p.y + sin(p.x * 0.18) * 0.8) + (patches - 0.5) * 2.5);
        track *= 1.0 - smoothstep(26.0, 34.0, abs(p.x));
        float plaza = 1.0 - smoothstep(8.6, 10.4, length(p - vec2(2.0, 0.0)) + (patches - 0.5) * 2.0);
        earth = max(earth * 0.85, max(track, plaza));
        vec3 painted = mix(mix(dawnGrass, duskGrass, dusk), mix(dawnEarth, duskEarth, dusk), earth);
        float pebbles = smoothstep(0.80, 0.86, noise(p * 2.7)) * earth;
        painted = mix(painted, painted * 1.22, pebbles);
        painted *= 0.86 + 0.28 * fbm(p * 1.7 + 9.0);
        diffuseColor.rgb = painted * 0.82;
        `,
      );
  };
  return material;
}

const WALL_DAWN = new Color(0xc9b28a);
const WALL_DUSK = new Color(0x77768f);
const ROCK_DAWN = new Color(0xa8947a);
const ROCK_DUSK = new Color(0x666880);
const HUT = new Color(0xb07a4c);

function stoneMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStone;\nvarying vec3 vStoneNormal;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvStone = position;\nvStoneNormal = normal;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vStone;\nvarying vec3 vStoneNormal;\n${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        vec3 side = abs(vStoneNormal);
        vec2 q = side.y > 0.6 ? vStone.xz : vec2(side.x > side.z ? vStone.z : vStone.x, vStone.y);
        // Irregular courses of stone with soft mortar lines.
        float course = floor(q.y / 0.62);
        float cell = q.x / 1.15 + hash21(vec2(course, 3.0));
        vec2 inner = vec2(fract(cell), fract(q.y / 0.62));
        float edge = min(min(inner.x, 1.0 - inner.x) * 1.15, min(inner.y, 1.0 - inner.y) * 0.62);
        float mortar = side.y > 0.6 ? 1.0 : smoothstep(0.02, 0.09, edge);
        float tone = 0.88 + 0.24 * hash21(vec2(floor(cell), course));
        diffuseColor.rgb *= mix(0.62, tone, mortar) * (0.84 + 0.32 * fbm(q * 2.3));
        diffuseColor.rgb *= 0.55 + 0.45 * smoothstep(0.0, 1.1, vStone.y);
        `,
      );
  };
  return material;
}

function extrude(obstacle: Obstacle): ExtrudeGeometry {
  const { points, height } = obstacle;
  const shape = new Shape();
  const bevel = obstacle.style === 'rock' ? 0.45 : 0.14;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < points.length; i += 2) {
    cx += points[i] / (points.length / 2);
    cy += points[i + 1] / (points.length / 2);
  }
  // The bevel grows outward, so the outline is pulled in: what you see is what blocks you.
  const inset = obstacle.style === 'rock' ? 0.8 : 0.985;
  for (let i = 0; i < points.length; i += 2) {
    const x = cx + (points[i] - cx) * inset;
    const y = cy + (points[i + 1] - cy) * inset;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const geometry = new ExtrudeGeometry(shape, {
    depth: Math.max(0.1, height - bevel),
    bevelEnabled: true,
    bevelSize: obstacle.style === 'rock' ? 0.3 : 0.05,
    bevelThickness: bevel,
    bevelSegments: obstacle.style === 'rock' ? 3 : 2,
  });
  geometry.rotateX(-Math.PI / 2);
  const dusk = duskAt(cx, cy);
  const base = new Color();
  if (obstacle.style === 'hut') base.copy(HUT);
  else if (obstacle.style === 'rock') base.lerpColors(ROCK_DAWN, ROCK_DUSK, dusk);
  else base.lerpColors(WALL_DAWN, WALL_DUSK, dusk);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) base.toArray(colors, i * 3);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.deleteAttribute('uv');
  return geometry;
}

/** Small blades that sway. They give the eye something to measure speed against. */
function grass(map: MapDef): InstancedMesh {
  const blade = new PlaneGeometry(0.13, 0.6, 1, 2);
  blade.translate(0, 0.3, 0);
  const position = blade.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    position.setX(i, position.getX(i) * (1 - position.getY(i) / 0.75));
  }
  const tuft = mergeGeometries(
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      // Each blade twice, back to back: the camera always sees a front.
      const turn = (i >> 1) * 0.9 + (i & 1) * Math.PI;
      i >>= 1;
      const matrix = new Matrix4()
        .makeRotationY(turn)
        .setPosition(Math.sin(i * 2.4) * 0.14, 0, Math.cos(i * 2.4) * 0.14);
      return blade.clone().applyMatrix4(matrix);
    }),
  );
  // Lit like the ground they grow from, otherwise single blades turn dark.
  const normal = tuft.getAttribute('normal');
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, 1, 0);
  const material = new MeshLambertMaterial();
  material.side = FrontSide;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = windTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        float phase = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.5;
        transformed.x += sin(uWind * 1.9 + phase) * 0.22 * position.y * position.y * 2.0;`,
      );
  };
  const count = 1500;
  const mesh = new InstancedMesh(tuft, material, count);
  const place = new Object3D();
  const color = new Color();
  const dawn = new Color(0xb79a3f);
  const dusk = new Color(0x5a7f86);
  let placed = 0;
  for (let i = 0; placed < count && i < count * 6; i++) {
    // Low-discrepancy positions: even cover without visible rows.
    const x = (((i * 0.754877666) % 1) - 0.5) * (map.width - 2);
    const y = (((i * 0.569840291) % 1) - 0.5) * (map.height - 2);
    const clump = Math.sin(x * 0.45 + 1.3) + Math.sin(y * 0.6) + Math.sin((x + y) * 0.23);
    if (clump < 0.35 || Math.abs(y) < 3.2 || Math.hypot(x - 2, y) < 10.5) continue;
    if (map.obstacles.some(({ points }) => pointInPolygon(x, y, points))) continue;
    place.position.set(x, 0, -y);
    place.rotation.y = i * 2.4;
    place.scale.setScalar(0.8 + ((i * 0.37) % 1) * 0.7);
    place.updateMatrix();
    mesh.setMatrixAt(placed, place.matrix);
    mesh.setColorAt(
      placed,
      color.lerpColors(dawn, dusk, duskAt(x, y)).multiplyScalar(0.8 + ((i * 0.61) % 1) * 0.4),
    );
    placed++;
  }
  mesh.count = placed;
  mesh.receiveShadow = true;
  return mesh;
}

/** Everything that stands still. Built from the same polygons that block movement. */
export function buildYard(map: MapDef): Group {
  const group = new Group();
  const ground = new Mesh(
    new PlaneGeometry(map.width + 60, map.height + 60).rotateX(-Math.PI / 2),
    groundMaterial(),
  );
  ground.receiveShadow = true;
  group.add(ground);

  const rim = 2;
  const w = map.width / 2;
  const h = map.height / 2;
  const frame: Obstacle[] = [
    [-w - rim, h, w + rim, h + rim],
    [-w - rim, -h - rim, w + rim, -h],
    [-w - rim, -h, -w, h],
    [w, -h, w + rim, h],
  ].map(([x0, y0, x1, y1]) => ({ points: [x0, y0, x1, y0, x1, y1, x0, y1], height: 2.4, style: 'wall' }));
  const solids = new Mesh(mergeGeometries([...map.obstacles, ...frame].map(extrude)), stoneMaterial());
  solids.castShadow = true;
  solids.receiveShadow = true;
  group.add(solids, grass(map));
  return group;
}
