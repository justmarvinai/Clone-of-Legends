import { DynamicDrawUsage, InstancedMesh, Matrix4, Object3D, type Scene } from 'three';
import type { Assets } from '../assets.ts';
import { castShadow } from '../shadows.ts';
import { unitMaterial } from '../units/material.ts';

/** Small models that abilities bring along in numbers, with the most that can be seen at once. */
const LIMITS = { coin: 48, sheep: 64, footman: 48, tomb: 44 } as const;
export type PieceName = keyof typeof LIMITS;

/** Who brings which of them along. */
export const PIECE_ASSETS: readonly { visual: string; asset: PieceName }[] = [
  { visual: 'nim.coin', asset: 'coin' },
  { visual: 'bastian.sheep', asset: 'sheep' },
  { visual: 'dunmarrow.column', asset: 'footman' },
  { visual: 'dunmarrow.ring', asset: 'tomb' },
];

/** How a piece stands, in radians. All of it is left out by most of them. */
interface Pose {
  /** Nose down. */
  pitch?: number;
  /** Over its right side. */
  roll?: number;
  scale?: number;
}

const UPRIGHT: Pose = {};

/** One draw call per kind of piece. Rebuilt every frame, like particles. Kinds nobody brought along do nothing. */
export class Pieces {
  private readonly kinds = new Map<PieceName, { mesh: InstancedMesh; own: Matrix4 }>();
  private readonly place = new Object3D();
  private readonly matrix = new Matrix4();

  constructor(scene: Scene, assets: Assets) {
    this.place.rotation.order = 'YZX';
    for (const name of Object.keys(LIMITS) as PieceName[]) {
      if (!assets.has(name)) continue;
      const { mesh: model, map, normalMap } = assets.model(name);
      model.updateMatrix();
      const mesh = new InstancedMesh(
        model.geometry,
        unitMaterial({ map, normalMap, world: true }),
        LIMITS[name],
      );
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.name = name;
      castShadow(mesh);
      scene.add(mesh);
      this.kinds.set(name, { mesh, own: model.matrix.clone() });
    }
  }

  begin(): void {
    for (const { mesh } of this.kinds.values()) mesh.count = 0;
  }

  /** `facing` is the direction it looks in, as in the rules. */
  add(name: PieceName, x: number, y: number, height: number, facing: number, pose: Pose = UPRIGHT): void {
    const kind = this.kinds.get(name);
    if (!kind || kind.mesh.count >= LIMITS[name]) return;
    const { place, matrix } = this;
    place.position.set(x, height, -y);
    place.rotation.set(pose.roll ?? 0, facing, -(pose.pitch ?? 0));
    place.scale.setScalar(pose.scale ?? 1);
    place.updateMatrix();
    matrix.multiplyMatrices(place.matrix, kind.own);
    kind.mesh.setMatrixAt(kind.mesh.count++, matrix);
  }

  end(): void {
    for (const { mesh } of this.kinds.values()) {
      mesh.visible = mesh.count > 0;
      if (mesh.count > 0) mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
