import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  ShaderMaterial,
  type Vector3,
} from 'three';
import type { Rgba } from './particles.ts';

const TRAILS = 12;
const POINTS = 16;
const LIFE = 0.2;

interface Trail {
  owner: number;
  /** x, y, z per point, newest first. */
  points: Float32Array;
  ages: Float32Array;
  count: number;
  color: Rgba;
  width: number;
}

/** Ribbons of light behind swinging weapons, all in one draw call. */
export class Trails {
  readonly mesh: Mesh;
  private readonly trails: Trail[] = [];
  private readonly geometry = new BufferGeometry();
  private readonly position: BufferAttribute;
  private readonly along: BufferAttribute;
  private readonly look: BufferAttribute;
  private readonly tint: BufferAttribute;

  constructor() {
    for (let i = 0; i < TRAILS; i++) {
      this.trails.push({
        owner: 0,
        points: new Float32Array(POINTS * 3),
        ages: new Float32Array(POINTS),
        count: 0,
        color: [1, 1, 1, 1],
        width: 1,
      });
    }
    const attribute = (name: string, size: number) => {
      const data = new BufferAttribute(new Float32Array(TRAILS * POINTS * 2 * size), size);
      data.setUsage(DynamicDrawUsage);
      this.geometry.setAttribute(name, data);
      return data;
    };
    this.position = attribute('position', 3);
    this.along = attribute('aAlong', 3);
    this.look = attribute('aLook', 3); // side, strength, width
    this.tint = attribute('aTint', 3);
    this.geometry.setIndex(new BufferAttribute(new Uint16Array(TRAILS * (POINTS - 1) * 6), 1));
    this.geometry.index!.setUsage(DynamicDrawUsage);
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aAlong;
        attribute vec3 aLook;
        attribute vec3 aTint;
        varying vec2 vShape;
        varying vec3 vTint;
        void main() {
          vec3 p = (viewMatrix * vec4(position, 1.0)).xyz;
          vec2 dir = (viewMatrix * vec4(aAlong, 0.0)).xy;
          dir = normalize(dir + vec2(1e-5, 0.0));
          p.xy += vec2(-dir.y, dir.x) * aLook.x * aLook.z * (0.25 + 0.75 * aLook.y);
          gl_Position = projectionMatrix * vec4(p, 1.0);
          vShape = aLook.xy;
          vTint = aTint;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vShape;
        varying vec3 vTint;
        void main() {
          float across = 1.0 - abs(vShape.x);
          float body = across * across * vShape.y * vShape.y;
          float core = smoothstep(0.7, 1.0, across) * vShape.y * vShape.y;
          gl_FragColor = vec4(vTint * body + (vTint * 0.4 + 0.6) * core, 1.0);
        }`,
    });
    this.mesh = new Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 21;
  }

  /** Call every frame while the weapon should leave light behind. */
  feed(owner: number, at: Vector3, color: Rgba, width: number): void {
    let trail = this.trails.find((candidate) => candidate.owner === owner);
    if (!trail) {
      trail = this.trails.find(({ count }) => count === 0);
      if (!trail) return;
      trail.owner = owner;
    }
    const { points, ages } = trail;
    points.copyWithin(3, 0, (POINTS - 1) * 3);
    ages.copyWithin(1, 0, POINTS - 1);
    points[0] = at.x;
    points[1] = at.y;
    points[2] = at.z;
    ages[0] = 0;
    trail.count = Math.min(POINTS, trail.count + 1);
    trail.color = color;
    trail.width = width;
  }

  update(dt: number): void {
    const { position, along, look, tint, geometry } = this;
    const index = geometry.index!;
    let corners = 0;
    let indices = 0;
    for (const trail of this.trails) {
      const { points, ages, color, width } = trail;
      while (trail.count > 0 && ages[trail.count - 1] >= LIFE) trail.count--;
      if (trail.count === 0) trail.owner = 0;
      for (let i = 0; i < trail.count && trail.count > 1; i++) {
        const a = Math.max(0, i - 1) * 3;
        const b = Math.min(trail.count - 1, i + 1) * 3;
        const strength = 1 - ages[i] / LIFE;
        for (const side of [-1, 1]) {
          position.setXYZ(corners, points[i * 3], points[i * 3 + 1], points[i * 3 + 2]);
          along.setXYZ(
            corners,
            points[a] - points[b],
            points[a + 1] - points[b + 1],
            points[a + 2] - points[b + 2],
          );
          look.setXYZ(corners, side, strength, width);
          tint.setXYZ(corners, color[0], color[1], color[2]);
          corners++;
        }
        if (i === 0) continue;
        for (const offset of [-4, -3, -2, -2, -3, -1]) index.setX(indices++, corners + offset);
      }
      for (let i = 0; i < trail.count; i++) ages[i] += dt;
    }
    geometry.setDrawRange(0, indices);
    this.mesh.visible = indices > 0;
    for (const data of [position, along, look, tint, index]) data.needsUpdate = true;
  }
}
