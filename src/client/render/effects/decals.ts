import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import type { Rgba } from './particles.ts';

const CAPACITY = 160;

/**
 * 0 ring, 1 line with arrow head, 2 filled circle, 3 expanding shock ring, 4 sundial ticks for clicks,
 * 5 box, 6 cone, 7 expanding shock cone.
 */
export type DecalShape = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Flat shapes on the ground: team rings, aiming aids, warnings, shock waves. Rebuilt every frame. */
export class Decals {
  readonly mesh: Mesh;
  private count = 0;
  private readonly geometry = new InstancedBufferGeometry();
  private readonly place: InstancedBufferAttribute;
  private readonly look: InstancedBufferAttribute;
  private readonly color: InstancedBufferAttribute;

  constructor() {
    const { geometry } = this;
    const quad = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    const attribute = (name: string) => {
      const data = new InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4);
      data.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, data);
      return data;
    };
    this.place = attribute('aPlace'); // x, z, half length, half width
    this.look = attribute('aLook'); // angle, shape, a, b
    this.color = attribute('aColor');
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      vertexShader: /* glsl */ `
        attribute vec4 aPlace;
        attribute vec4 aLook;
        attribute vec4 aColor;
        varying vec2 vUv;
        varying vec2 vHalf;
        varying vec3 vLook;
        varying vec4 vColor;
        void main() {
          vec2 local = position.xz * aPlace.zw;
          float c = cos(aLook.x);
          float s = sin(aLook.x);
          vec2 world = aPlace.xy + vec2(local.x * c + local.y * s, -local.x * s + local.y * c);
          gl_Position = projectionMatrix * viewMatrix * vec4(world.x, 0.04, world.y, 1.0);
          vUv = position.xz;
          vHalf = aPlace.zw;
          vLook = aLook.yzw;
          vColor = aColor;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec2 vHalf;
        varying vec3 vLook;
        varying vec4 vColor;
        float band(float d, float width) {
          float soft = fwidth(d) * 1.2;
          return 1.0 - smoothstep(width - soft, width + soft, abs(d));
        }
        void main() {
          float r = length(vUv);
          float alpha = 0.0;
          vec2 p = vUv * vHalf;
          if (vLook.x < 0.5) {
            float edge = (1.0 - r) * vHalf.x;
            alpha = band(edge - vLook.y, vLook.y);
            alpha += vLook.z * step(r, 1.0) * (0.35 + 0.65 * r * r);
          } else if (vLook.x < 1.5) {
            float tip = vHalf.y * 1.6;
            float along = p.x + vHalf.x;
            float body = vHalf.x * 2.0 - along;
            float width = body < tip ? vHalf.y * 1.0 * (body / tip) : vHalf.y * 0.74;
            float inside = width - abs(p.y);
            float soft = fwidth(p.y) * 1.2;
            float fill = smoothstep(-soft, soft, inside);
            float rim = fill * (1.0 - smoothstep(0.05, 0.05 + soft, inside));
            float fade = smoothstep(0.0, vHalf.y * 2.5, along);
            alpha = (fill * (0.22 + 0.2 * vUv.x * vUv.x) + rim * 0.8) * fade;
            alpha += fill * vLook.y * step(along, vHalf.x * 2.0 * vLook.y) * 0.45;
          } else if (vLook.x < 2.5) {
            alpha = smoothstep(1.0, 0.0, r);
          } else if (vLook.x < 3.5) {
            float at = 1.0 - (1.0 - vLook.y) * (1.0 - vLook.y);
            float width = mix(0.22, 0.02, vLook.y);
            float d = r - at * (1.0 - width);
            alpha = smoothstep(width, 0.0, abs(d)) * (1.0 - vLook.y);
          } else if (vLook.x > 4.5 && vLook.x < 5.5) {
            vec2 gap = vHalf - abs(p);
            float edge = min(gap.x, gap.y);
            float soft = fwidth(edge) * 1.2;
            alpha = 0.2 + 0.8 * (1.0 - smoothstep(0.05, 0.05 + soft, edge));
          } else if (vLook.x > 5.5) {
            // Opening angle in vLook.y, for shock cones the age in vLook.z.
            float angle = abs(atan(vUv.y, vUv.x));
            float side = (vLook.y * 0.5 - angle) * r * vHalf.x;
            float edge = min(side, (1.0 - r) * vHalf.x);
            float soft = fwidth(edge) * 1.2;
            float inside = smoothstep(-soft, soft, edge);
            if (vLook.x < 6.5) {
              alpha = inside * (0.16 + 0.14 * r + 0.75 * (1.0 - smoothstep(0.05, 0.05 + soft, edge)));
            } else {
              float at = 1.0 - (1.0 - vLook.z) * (1.0 - vLook.z);
              float front = smoothstep(0.3, 0.0, abs(r - at * 0.92));
              alpha = smoothstep(0.0, 0.5, side) * (front + 0.25 * step(r, at)) * (1.0 - vLook.z) * step(r, 1.0);
            }
          } else {
            // A small sundial: eight ticks draw in while their shadow turns.
            float ease = 1.0 - (1.0 - vLook.y) * (1.0 - vLook.y);
            float angle = atan(vUv.y, vUv.x) + ease * 0.7;
            float sector = abs(fract(angle * 8.0 / 6.2831853) - 0.5) * 2.0;
            float inner = mix(0.62, 0.3, ease);
            float tick = smoothstep(0.62, 0.8, sector) * smoothstep(inner, inner + 0.05, r) * smoothstep(inner + 0.36, inner + 0.28, r);
            float dot = smoothstep(0.16, 0.08, r);
            alpha = (tick + dot) * (1.0 - vLook.y * vLook.y);
          }
          alpha *= vColor.a;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(vColor.rgb, min(1.0, alpha));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  begin(): void {
    this.count = 0;
  }

  /** Coordinates are simulation coordinates. `a` and `b` depend on the shape. */
  add(
    shape: DecalShape,
    x: number,
    y: number,
    halfX: number,
    halfY: number,
    angle: number,
    color: Rgba,
    a = 0,
    b = 0,
  ): void {
    if (this.count >= CAPACITY) return;
    const i = this.count++;
    this.place.setXYZW(i, x, -y, halfX, halfY);
    this.look.setXYZW(i, angle, shape, a, b);
    this.color.setXYZW(i, color[0], color[1], color[2], color[3]);
  }

  ring(x: number, y: number, radius: number, color: Rgba, thickness = 0.05, fill = 0): void {
    this.add(0, x, y, radius, radius, 0, color, thickness, fill);
  }

  /** Strip starting at (x, y). `progress` fills it from the start, for warnings. */
  line(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    length: number,
    width: number,
    color: Rgba,
    progress = 0,
  ): void {
    const half = length / 2;
    this.add(1, x + dirX * half, y + dirY * half, half, width / 2, Math.atan2(dirY, dirX), color, progress);
  }

  /** Rectangle around (x, y): `length` along the direction, `width` across. */
  box(x: number, y: number, dirX: number, dirY: number, length: number, width: number, color: Rgba): void {
    this.add(5, x, y, length / 2, width / 2, Math.atan2(dirY, dirX), color);
  }

  /** `spread` is the full opening angle. With an `age` from 0 to 1 it becomes a wave that runs outward. */
  cone(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    range: number,
    spread: number,
    color: Rgba,
    age?: number,
  ): void {
    this.add(age === undefined ? 6 : 7, x, y, range, range, Math.atan2(dirY, dirX), color, spread, age);
  }

  end(): void {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    for (const attribute of [this.place, this.look, this.color]) attribute.needsUpdate = true;
  }
}
