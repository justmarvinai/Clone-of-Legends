import { Group, Mesh } from 'three';
import type { Scenery } from '../../../sim/core/mapdef.ts';
import type { Assets } from '../assets.ts';
import type { CameraRig } from '../camera.ts';
import { unitMaterial } from '../units/material.ts';

export const SAIL_ASSET = 'windmill_sails';
/** Middle of the wheel on a windmill, in its own axes. */
const HUB = [2.1, 5.7, 0] as const;

/** Wheels of the windmills. They turn in the same wind that moves the grass, each at its own pace. */
export class Sails {
  readonly group = new Group();
  private readonly wheels: { mesh: Mesh; x: number; y: number; pace: number }[];

  constructor(mills: readonly Scenery[], assets: Assets) {
    if (mills.length === 0) {
      this.wheels = [];
      return;
    }
    const { mesh: model, map, normalMap } = assets.model(SAIL_ASSET);
    const material = unitMaterial({ map, normalMap, world: true });
    this.wheels = mills.map(({ x, y, turn, scale, height = 0 }, i) => {
      const mill = new Group();
      mill.position.set(x, height, -y);
      mill.rotation.y = turn;
      mill.scale.setScalar(scale);
      const hub = new Group();
      hub.position.set(...HUB);
      const mesh = new Mesh(model.geometry, material);
      mesh.position.copy(model.position);
      mesh.quaternion.copy(model.quaternion);
      mesh.scale.copy(model.scale);
      mesh.castShadow = mesh.receiveShadow = true;
      hub.add(mesh);
      mill.add(hub);
      this.group.add(mill);
      return { mesh, x, y, pace: 0.42 + (i % 3) * 0.07 };
    });
  }

  update(time: number, rig: CameraRig): void {
    for (const { mesh, x, y, pace } of this.wheels) {
      const hub = mesh.parent!;
      hub.visible = rig.covers(x, y, 12);
      if (hub.visible) hub.rotation.x = time * pace;
    }
  }

  dispose(): void {
    (this.wheels[0]?.mesh.material as { dispose(): void } | undefined)?.dispose();
  }
}
