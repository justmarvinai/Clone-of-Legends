import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Object3D } from 'three';
import type { Scenery } from '../../../sim/core/mapdef.ts';
import type { Assets } from '../assets.ts';
import type { CameraRig } from '../camera.ts';
import { castShadow } from '../shadows.ts';
import { unitMaterial } from '../units/material.ts';

/** The camera has to move this far before the pieces are chosen again. */
const PATIENCE = 1.5;

interface Kind {
  mesh: InstancedMesh;
  items: readonly Scenery[];
  matrices: Float32Array;
  colors: Float32Array;
  /** Size of the largest piece, so that none disappears at the edge of the screen. */
  reach: number;
}

/** All pieces of scenery: one draw call per kind, and only the pieces around the camera are in it. */
export class Scatter {
  readonly meshes: InstancedMesh[];
  private readonly kinds: Kind[];
  private lastX = Number.NaN;
  private lastZ = 0;
  private lastDistance = 0;

  constructor(pieces: readonly Scenery[], assets: Assets) {
    this.kinds = [...Map.groupBy(pieces, ({ piece }) => piece)].map(([piece, items]) => {
      const { mesh: model, map, normalMap } = assets.model(piece);
      model.updateMatrix();
      const material = unitMaterial({ map, normalMap, world: true });
      const mesh = new InstancedMesh(model.geometry, material, items.length);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(items.length * 3), 3);
      mesh.instanceColor.setUsage(DynamicDrawUsage);
      castShadow(mesh);
      mesh.frustumCulled = false;
      mesh.name = piece;
      return {
        mesh,
        items,
        matrices: matricesOf(items, model.matrix),
        colors: colorsOf(items),
        reach: reachOf(model, items),
      };
    });
    this.meshes = this.kinds.map(({ mesh }) => mesh);
  }

  update(rig: CameraRig): void {
    const { focus } = rig;
    const { distance } = rig;
    const moved = Math.abs(focus.x - this.lastX) + Math.abs(focus.z - this.lastZ);
    if (moved < PATIENCE && Math.abs(distance - this.lastDistance) < 1) return;
    this.lastX = focus.x;
    this.lastZ = focus.z;
    this.lastDistance = distance;
    for (const { mesh, items, matrices, colors, reach } of this.kinds) {
      const { array } = mesh.instanceMatrix;
      const paint = mesh.instanceColor!;
      let count = 0;
      for (let i = 0; i < items.length; i++) {
        if (!rig.covers(items[i].x, items[i].y, reach + PATIENCE)) continue;
        for (let k = 0; k < 16; k++) array[count * 16 + k] = matrices[i * 16 + k];
        for (let k = 0; k < 3; k++) paint.array[count * 3 + k] = colors[i * 3 + k];
        count++;
      }
      mesh.count = count;
      mesh.visible = count > 0;
      if (count === 0) continue;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, count * 16);
      mesh.instanceMatrix.needsUpdate = true;
      paint.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      mesh.dispose();
      (mesh.material as { dispose(): void }).dispose();
    }
  }
}

function matricesOf(items: readonly Scenery[], own: Matrix4): Float32Array {
  const place = new Object3D();
  const matrix = new Matrix4();
  const out = new Float32Array(items.length * 16);
  items.forEach(({ x, y, turn, scale, height = 0 }, i) => {
    place.position.set(x, height, -y);
    place.rotation.y = turn;
    place.scale.setScalar(scale);
    place.updateMatrix();
    matrix.multiplyMatrices(place.matrix, own).toArray(out, i * 16);
  });
  return out;
}

/** Loose rocks have the tone of the cliffs, and no two trees are quite the same. */
const TONES: readonly (readonly [RegExp, readonly [number, number, number]])[] = [
  [/^rock/, [0.62, 0.55, 0.47]],
  [/^(rimwall|ruin|gnomon)/, [0.86, 0.82, 0.76]],
  [/^tree/, [0.92, 0.92, 0.92]],
];

function colorsOf(items: readonly Scenery[]): Float32Array {
  const out = new Float32Array(items.length * 3).fill(1);
  const tone = TONES.find(([name]) => name.test(items[0].piece))?.[1];
  if (!tone) return out;
  items.forEach(({ x, y }, i) => {
    const bright = 0.86 + 0.28 * Math.abs((x * 3.17 + y * 7.31) % 1);
    for (let k = 0; k < 3; k++) out[i * 3 + k] = tone[k] * bright;
  });
  return out;
}

function reachOf(model: InstancedMesh | Object3D, items: readonly Scenery[]): number {
  const { geometry } = model as InstancedMesh;
  geometry.computeBoundingSphere();
  const { radius, center } = geometry.boundingSphere!;
  const own = model.matrix.getMaxScaleOnAxis() * (radius + center.length());
  return own * Math.max(...items.map(({ scale }) => scale));
}
