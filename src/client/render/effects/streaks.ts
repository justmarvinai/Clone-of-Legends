import {
  AdditiveBlending,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import type { Rgba } from './particles.ts';

const CAPACITY = 640;

/** Glowing lines between two points in the air: bullet traces and beams. Rebuilt every frame. */
export class Streaks {
  readonly mesh: Mesh;
  private count = 0;
  private readonly geometry = new InstancedBufferGeometry();
  private readonly from: InstancedBufferAttribute;
  private readonly to: InstancedBufferAttribute;
  private readonly color: InstancedBufferAttribute;

  constructor() {
    const { geometry } = this;
    const quad = new PlaneGeometry(1, 2);
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    const attribute = (name: string, size: number) => {
      const data = new InstancedBufferAttribute(new Float32Array(CAPACITY * size), size);
      data.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, data);
      return data;
    };
    this.from = attribute('aFrom', 4); // position, width
    this.to = attribute('aTo', 3);
    this.color = attribute('aColor', 4);
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec4 aFrom;
        attribute vec3 aTo;
        attribute vec4 aColor;
        varying vec2 vUv;
        varying vec4 vColor;
        void main() {
          float t = position.x + 0.5;
          vec3 a = (viewMatrix * vec4(aFrom.xyz, 1.0)).xyz;
          vec3 b = (viewMatrix * vec4(aTo, 1.0)).xyz;
          vec2 dir = b.xy - a.xy;
          float len = length(dir);
          dir = len > 0.0001 ? dir / len : vec2(1.0, 0.0);
          vec3 p = mix(a, b, t);
          p.xy += vec2(-dir.y, dir.x) * position.y * aFrom.w * 0.5 + dir * (t - 0.5) * aFrom.w;
          gl_Position = projectionMatrix * vec4(p, 1.0);
          vUv = vec2(t, position.y);
          vColor = aColor;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec4 vColor;
        void main() {
          float across = 1.0 - abs(vUv.y);
          float head = smoothstep(1.0, 0.94, vUv.x);
          float tail = vUv.x * vUv.x;
          float glow = across * across * tail * head;
          float core = smoothstep(0.62, 0.95, across) * tail * head;
          gl_FragColor = vec4(vColor.rgb * glow * 1.6 + (vColor.rgb * 0.5 + 0.7) * core * 2.4, vColor.a * min(1.0, glow + core));
        }`,
    });
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 21;
  }

  begin(): void {
    this.count = 0;
  }

  /** World coordinates. The trace is brightest at its end. */
  add(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    width: number,
    color: Rgba,
  ): void {
    if (this.count >= CAPACITY) return;
    const i = this.count++;
    this.from.setXYZW(i, ax, ay, az, width);
    this.to.setXYZ(i, bx, by, bz);
    this.color.setXYZW(i, color[0], color[1], color[2], color[3]);
  }

  end(): void {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    for (const attribute of [this.from, this.to, this.color]) attribute.needsUpdate = true;
  }
}
