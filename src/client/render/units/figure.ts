import { type Bone, Group, type Object3D, type SkinnedMesh, type Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { Slot } from '../../../sim/core/constants.ts';
import { FLAG, type UnitView } from '../../../worker/protocol.ts';
import type { ModelAsset } from '../assets.ts';
import { ease, Spring } from '../motion.ts';
import { castShadow } from '../shadows.ts';
import { Animator, type FigureLook } from './animator.ts';
import { type UnitMaterial, unitMaterial } from './material.ts';
import type { UnitModel } from './model.ts';
import { applyPose } from './pose.ts';

const MAX_LEAN = 0.35;
const lean = (value: number) => Math.max(-MAX_LEAN, Math.min(MAX_LEAN, value));

/** A champion: a skinned model of its own, with full shading. Faces +X. */
export class FigureModel implements UnitModel {
  readonly root = new Group();
  readonly lights: UnitMaterial;
  private readonly body = new Group();
  private readonly bones: readonly Bone[];
  private animator: Animator;
  private readonly asset: ModelAsset;
  private readonly look: FigureLook;
  private readonly spots = new Map<string, Object3D>();
  private readonly pitch = new Spring(190, 17);
  private readonly roll = new Spring(190, 17);
  private lastSpeed = 0;

  constructor(asset: ModelAsset, look: FigureLook) {
    this.asset = asset;
    this.look = look;
    this.animator = new Animator(asset.clips!, look);
    this.lights = unitMaterial({ map: asset.map, normalMap: asset.normalMap });
    const copy = clone(asset.scene);
    let mesh: SkinnedMesh | null = null;
    copy.traverse((node) => {
      if ((node as SkinnedMesh).isSkinnedMesh) mesh = node as SkinnedMesh;
      this.spots.set(node.name, node);
    });
    const skinned = mesh! as SkinnedMesh;
    skinned.material = this.lights;
    castShadow(skinned);
    // The clips move far beyond the resting pose, so the stored bounds do not fit.
    skinned.frustumCulled = false;
    this.bones = skinned.skeleton.bones;
    this.body.add(copy);
    this.root.add(this.body);
  }

  reset(): void {
    this.animator = new Animator(this.asset.clips!, this.look);
    this.lights.flash.value = this.lights.hover.value = this.lights.fade.value = 0;
  }

  release(action: Slot | 'attack'): void {
    this.animator.release(action);
  }

  play(clip: string): void {
    this.animator.play(clip);
  }

  gesture(clip: string): void {
    this.animator.gesture(clip);
  }

  hit(dirX: number, dirY: number, strength: number): void {
    // From world directions to the axes of the figure.
    const cos = Math.cos(this.root.rotation.y);
    const sin = Math.sin(this.root.rotation.y);
    this.pitch.kick((dirX * cos + dirY * sin) * strength * 1.1);
    this.roll.kick((-dirX * sin + dirY * cos) * strength * 1.1);
  }

  socket(name: string, out: Vector3): Vector3 {
    return (this.spots.get(name) ?? this.spots.get('chest') ?? this.root).getWorldPosition(out);
  }

  update(view: UnitView, speed: number, dt: number, time: number): void {
    this.animator.update(view, speed, dt, time);
    applyPose(this.animator.pose, this.bones);
    const { flame } = this.look;
    if (flame) {
      const lit = (view.flags & FLAG.alive) !== 0 && !flame.includes(view.stance);
      this.lights.power.value = ease(this.lights.power.value, lit ? 1 : 0, lit ? 9 : 16, dt);
    }
    // Weight shifts when somebody starts, stops or gets hit.
    if (dt > 0) this.pitch.kick((speed - this.lastSpeed) * 0.32);
    this.lastSpeed = speed;
    this.body.rotation.z = -lean(this.pitch.update(dt));
    this.body.rotation.x = lean(this.roll.update(dt));
  }
}
