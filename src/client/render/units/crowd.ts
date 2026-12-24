import {
  type Bone,
  DataTexture,
  DynamicDrawUsage,
  FloatType,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshDepthMaterial,
  type MeshLambertMaterial,
  NearestFilter,
  RGBAFormat,
  type SkinnedMesh,
  Vector3,
} from 'three';
import type { Slot } from '../../../sim/core/constants.ts';
import type { UnitView } from '../../../worker/protocol.ts';
import type { ModelAsset } from '../assets.ts';
import { Spring } from '../motion.ts';
import { castShadow } from '../shadows.ts';
import { Animator, type FigureLook } from './animator.ts';
import { unitMaterial } from './material.ts';
import type { UnitLights, UnitModel } from './model.ts';
import { BONE_STRIDE } from './pose.ts';

/** Minions of one kind that can be on screen at once. */
const CAPACITY = 64;
/** Numbers per bone in the texture: three rows of a matrix. */
const ROW = 12;

const CROWD_VERTEX = /* glsl */ `
#include <common>
uniform sampler2D uBones;
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute vec3 aLights;
varying vec3 vLights;
mat4 boneOf(float bone) {
  int x = int(bone) * 3;
  vec4 a = texelFetch(uBones, ivec2(x, gl_InstanceID), 0);
  vec4 b = texelFetch(uBones, ivec2(x + 1, gl_InstanceID), 0);
  vec4 c = texelFetch(uBones, ivec2(x + 2, gl_InstanceID), 0);
  return transpose(mat4(a, b, c, vec4(0.0, 0.0, 0.0, 1.0)));
}`;

const CROWD_BONES = /* glsl */ `
mat4 crowd = boneOf(skinIndex.x) * skinWeight.x + boneOf(skinIndex.y) * skinWeight.y
  + boneOf(skinIndex.z) * skinWeight.z + boneOf(skinIndex.w) * skinWeight.w;
vLights = aLights;`;

/** All minions of one kind in a single draw call. Their poses travel to the graphics card in a small texture. */
export class Crowd {
  readonly mesh: InstancedMesh;
  readonly asset: ModelAsset;
  readonly parents: Int16Array;
  readonly inverses: Float32Array;
  private readonly data: Float32Array;
  private readonly bones: DataTexture;
  private readonly lights: InstancedBufferAttribute;
  private readonly spare: PuppetModel[] = [];
  private count = 0;

  constructor(asset: ModelAsset) {
    this.asset = asset;
    const { skeleton, geometry } = asset.mesh as SkinnedMesh;
    this.parents = Int16Array.from(skeleton.bones, ({ parent }) => skeleton.bones.indexOf(parent as Bone));
    this.inverses = new Float32Array(skeleton.bones.length * ROW);
    skeleton.boneInverses.forEach(({ elements: e }, i) => {
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 4; col++) this.inverses[i * ROW + row * 4 + col] = e[col * 4 + row];
      }
    });
    const width = skeleton.bones.length * 3;
    this.data = new Float32Array(width * CAPACITY * 4);
    this.bones = new DataTexture(this.data, width, CAPACITY, RGBAFormat, FloatType);
    this.bones.minFilter = this.bones.magFilter = NearestFilter;

    const uniforms = { uBones: { value: this.bones } };
    const material = unitMaterial({ map: asset.map, normalMap: asset.normalMap, crowd: true });
    const own = geometry.clone();
    this.lights = new InstancedBufferAttribute(new Float32Array(CAPACITY * 3), 3);
    this.lights.setUsage(DynamicDrawUsage);
    own.setAttribute('aLights', this.lights);
    this.mesh = new InstancedMesh(own, patch(material, uniforms), CAPACITY);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.customDepthMaterial = patch(new MeshDepthMaterial(), uniforms);
    castShadow(this.mesh);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  obtain(look: FigureLook): PuppetModel {
    return this.spare.pop() ?? new PuppetModel(this, look);
  }

  /** Takes a figure back that nobody needs any more. */
  giveBack(puppet: PuppetModel): void {
    puppet.reset();
    this.spare.push(puppet);
  }

  begin(): void {
    this.count = 0;
  }

  add(puppet: PuppetModel): void {
    if (this.count >= CAPACITY) return;
    const i = this.count++;
    puppet.root.updateMatrix();
    this.mesh.setMatrixAt(i, puppet.root.matrix);
    puppet.writeBones(this.data, i * this.parents.length * ROW);
    const { flash, hover, fade } = puppet.lights;
    this.lights.setXYZ(i, flash.value, hover.value, fade.value);
  }

  end(): void {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count === 0) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.lights.needsUpdate = true;
    this.bones.needsUpdate = true;
  }
}

function patch<T extends MeshLambertMaterial | MeshDepthMaterial>(
  material: T,
  uniforms: Record<string, { value: unknown }>,
): T {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', CROWD_VERTEX)
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>\n${CROWD_BONES}\nobjectNormal = mat3(crowd) * objectNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${material.type === 'MeshDepthMaterial' ? CROWD_BONES : ''}\ntransformed = (crowd * vec4(transformed, 1.0)).xyz;`,
      );
  };
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `crowd-${material.type === 'MeshDepthMaterial' ? 'depth' : key}`;
  return material;
}

const models = new Float32Array(64 * ROW);
const point = new Vector3();
const place = new Matrix4();

/** One minion. It has no mesh of its own, the crowd draws it. */
export class PuppetModel implements UnitModel {
  readonly root = new Group();
  readonly lights: UnitLights = { flash: { value: 0 }, hover: { value: 0 }, fade: { value: 0 } };
  readonly crowd: Crowd;
  private readonly look: FigureLook;
  private animator: Animator;
  private readonly pitch = new Spring(210, 15);
  private readonly roll = new Spring(210, 15);

  constructor(crowd: Crowd, look: FigureLook) {
    this.crowd = crowd;
    this.look = look;
    this.animator = new Animator(crowd.asset.clips!, look);
  }

  reset(): void {
    this.animator = new Animator(this.crowd.asset.clips!, this.look);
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
    const cos = Math.cos(this.root.rotation.y);
    const sin = Math.sin(this.root.rotation.y);
    this.pitch.kick((dirX * cos + dirY * sin) * strength * 2.4);
    this.roll.kick((-dirX * sin + dirY * cos) * strength * 2.4);
  }

  socket(_name: string, out: Vector3): Vector3 {
    // Close enough for sparks and seeds: in front of the chest.
    this.root.updateMatrix();
    return out.copy(point.set(0.45, 1.05, 0)).applyMatrix4(place.copy(this.root.matrix));
  }

  update(view: UnitView, speed: number, dt: number, time: number): void {
    this.animator.update(view, speed, dt, time);
    this.root.rotation.order = 'YXZ';
    this.root.rotation.z = -Math.max(-0.5, Math.min(0.5, this.pitch.update(dt)));
    this.root.rotation.x = Math.max(-0.5, Math.min(0.5, this.roll.update(dt)));
  }

  /** Walks down the skeleton and writes `bone matrix x resting pose inverse` for every bone. */
  writeBones(out: Float32Array, offset: number): void {
    const { pose } = this.animator;
    const { parents, inverses } = this.crowd;
    for (let i = 0; i < parents.length; i++) {
      const p = i * BONE_STRIDE;
      const x = pose[p + 3];
      const y = pose[p + 4];
      const z = pose[p + 5];
      const w = pose[p + 6];
      const m = i * ROW;
      models[m] = 1 - 2 * (y * y + z * z);
      models[m + 1] = 2 * (x * y - z * w);
      models[m + 2] = 2 * (x * z + y * w);
      models[m + 3] = pose[p];
      models[m + 4] = 2 * (x * y + z * w);
      models[m + 5] = 1 - 2 * (x * x + z * z);
      models[m + 6] = 2 * (y * z - x * w);
      models[m + 7] = pose[p + 1];
      models[m + 8] = 2 * (x * z - y * w);
      models[m + 9] = 2 * (y * z + x * w);
      models[m + 10] = 1 - 2 * (x * x + y * y);
      models[m + 11] = pose[p + 2];
      if (parents[i] >= 0) multiply(models, parents[i] * ROW, models, m, models, m);
      multiply(models, m, inverses, m, out, offset + m);
    }
  }
}

/** Product of two matrices of three rows, the fourth row is always 0 0 0 1. Works in place. */
function multiply(
  a: Float32Array,
  i: number,
  b: Float32Array,
  j: number,
  out: Float32Array,
  o: number,
): void {
  for (let col = 0; col < 4; col++) {
    const x = b[j + col];
    const y = b[j + 4 + col];
    const z = b[j + 8 + col];
    const last = col === 3 ? 1 : 0;
    out[o + col] = a[i] * x + a[i + 1] * y + a[i + 2] * z + a[i + 3] * last;
    out[o + 4 + col] = a[i + 4] * x + a[i + 5] * y + a[i + 6] * z + a[i + 7] * last;
    out[o + 8 + col] = a[i + 8] * x + a[i + 9] * y + a[i + 10] * z + a[i + 11] * last;
  }
}
