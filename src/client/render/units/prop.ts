import { Group, type Mesh, type Object3D, type Vector3 } from 'three';
import type { UnitView } from '../../../worker/protocol.ts';
import type { ModelAsset } from '../assets.ts';
import { Spring } from '../motion.ts';
import { castShadow } from '../shadows.ts';
import { type UnitMaterial, unitMaterial } from './material.ts';
import type { UnitModel } from './model.ts';

/** Units without a skeleton: towers and the straw figures of the practice corner. */
export class PropModel implements UnitModel {
  readonly root = new Group();
  readonly lights: UnitMaterial;
  private readonly body = new Group();
  private readonly spots = new Map<string, Object3D>();
  private readonly give: number;
  private readonly pitch = new Spring(150, 7);
  private readonly roll = new Spring(150, 7);

  /** `give` is how far a hit makes it sway. Stone does not move. */
  constructor(asset: ModelAsset, give: number) {
    this.give = give;
    this.lights = unitMaterial({ map: asset.map, normalMap: asset.normalMap, world: true });
    const copy = asset.scene.clone();
    copy.traverse((node) => {
      this.spots.set(node.name, node);
      if (!(node as Mesh).isMesh) return;
      (node as Mesh).material = this.lights;
      castShadow(node);
    });
    this.body.add(copy);
    this.root.add(this.body);
  }

  reset(): void {}

  release(): void {}

  play(): void {}
  gesture(): void {}

  hit(dirX: number, dirY: number, strength: number): void {
    const cos = Math.cos(this.root.rotation.y);
    const sin = Math.sin(this.root.rotation.y);
    this.pitch.kick((dirX * cos + dirY * sin) * strength * this.give);
    this.roll.kick((-dirX * sin + dirY * cos) * strength * this.give);
  }

  socket(name: string, out: Vector3): Vector3 {
    return (this.spots.get(name) ?? this.root).getWorldPosition(out);
  }

  update(_view: UnitView, _speed: number, dt: number): void {
    if (this.give === 0) return;
    this.body.rotation.z = -this.pitch.update(dt);
    this.body.rotation.x = this.roll.update(dt);
  }
}
