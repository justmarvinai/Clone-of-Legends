import { BufferAttribute, BufferGeometry, Group, Mesh, type MeshLambertMaterial } from 'three';
import { TERRAIN_STEP } from '../../../sim/core/terrain.ts';
import type { Land } from './land.ts';

/** Squares of the mesh are drawn or skipped as a whole. In cells of the terrain table. */
const CHUNK = 48;
/** Rock starts a little below the ground so that no gap shows at its foot. */
const FOOT = 0.06;

/** Mesh of all rock, cut into squares. */
export function createCliffs(land: Land, material: MeshLambertMaterial): Group {
  const group = new Group();
  if (!land.hasRock) return group;
  const { cols, rows, minX, minY, depth } = land.terrain;
  const count = cols * rows;
  const positions = new Float32Array(count * 3);
  const depths = new Float32Array(count);
  const point = { x: 0, y: 0 };
  const slope = { x: 0, y: 0 };
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      point.x = minX + col * TERRAIN_STEP;
      point.y = minY + row * TERRAIN_STEP;
      if (depth[i] < -1.2) continue;
      const settled = land.settle(point, depth[i]);
      land.slope(point.x, point.y, slope);
      depths[i] = settled;
      positions[i * 3] = point.x;
      positions[i * 3 + 1] = settled <= 0 ? -FOOT : land.height(point.x, point.y, settled, slope.y);
      positions[i * 3 + 2] = -point.y;
    }
  }
  const solid = (i: number) =>
    depth[i] > 0.02 || depth[i + 1] > 0.02 || depth[i + cols] > 0.02 || depth[i + cols + 1] > 0.02;
  const normals = smoothNormals(positions, cols, rows, solid);
  const slot = new Int32Array(count);
  for (let row0 = 0; row0 < rows - 1; row0 += CHUNK) {
    for (let col0 = 0; col0 < cols - 1; col0 += CHUNK) {
      const used: number[] = [];
      const index: number[] = [];
      const use = (i: number) => {
        if (slot[i] === 0) slot[i] = used.push(i);
        index.push(slot[i] - 1);
      };
      for (let row = row0; row < Math.min(rows - 1, row0 + CHUNK); row++) {
        for (let col = col0; col < Math.min(cols - 1, col0 + CHUNK); col++) {
          const i = row * cols + col;
          if (!solid(i)) continue;
          for (const corner of cornersOf(positions, i, cols)) use(corner);
        }
      }
      for (const i of used) slot[i] = 0;
      if (used.length === 0) continue;
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', pickOut(positions, used, 3));
      geometry.setAttribute('normal', pickOut(normals, used, 3));
      geometry.setAttribute('aDepth', pickOut(depths, used, 1));
      geometry.setIndex(index);
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
  }
  return group;
}

/** Two triangles of a cell. The diagonal follows the step lines, otherwise the edges look like saws. */
function cornersOf(positions: Float32Array, i: number, cols: number): number[] {
  const [a, b, c, d] = [i, i + 1, i + cols + 1, i + cols];
  const y = (k: number) => positions[k * 3 + 1];
  return Math.abs(y(a) - y(c)) <= Math.abs(y(b) - y(d)) ? [a, b, c, a, c, d] : [a, b, d, b, c, d];
}

function pickOut(source: Float32Array, used: readonly number[], size: number): BufferAttribute {
  const out = new Float32Array(used.length * size);
  used.forEach((from, to) => {
    for (let k = 0; k < size; k++) out[to * size + k] = source[from * size + k];
  });
  return new BufferAttribute(out, size);
}

function smoothNormals(
  p: Float32Array,
  cols: number,
  rows: number,
  solid: (i: number) => boolean,
): Float32Array {
  const normals = new Float32Array(p.length);
  for (let row = 0; row < rows - 1; row++) {
    for (let col = 0; col < cols - 1; col++) {
      const i = row * cols + col;
      if (!solid(i)) continue;
      const corners = cornersOf(p, i, cols);
      for (let t = 0; t < 6; t += 3) {
        const [a, b, c] = [corners[t] * 3, corners[t + 1] * 3, corners[t + 2] * 3];
        const ux = p[b] - p[a];
        const uy = p[b + 1] - p[a + 1];
        const uz = p[b + 2] - p[a + 2];
        const vx = p[c] - p[a];
        const vy = p[c + 1] - p[a + 1];
        const vz = p[c + 2] - p[a + 2];
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        for (const k of [a, b, c]) {
          normals[k] += nx;
          normals[k + 1] += ny;
          normals[k + 2] += nz;
        }
      }
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    if (length === 0) normals[i + 1] = 1;
    else for (let k = 0; k < 3; k++) normals[i + k] /= length;
  }
  return normals;
}
