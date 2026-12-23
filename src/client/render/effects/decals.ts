import {
  CustomBlending,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import { NOISE } from '../noise.glsl.ts';
import type { Rgba } from './particles.ts';

const CAPACITY = 320;

/**
 * 0 ring, 1 line with arrow head, 2 filled circle, 3 expanding shock ring, 4 sundial ticks for clicks,
 * 5 box, 6 cone, 7 expanding shock cone, 8 stain, 9 cracks in the ground.
 */
export type DecalShape = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/** Flat shapes on the ground: team rings, aiming aids, warnings, shock waves. Rebuilt every frame. */
export class Decals {
  readonly mesh: Mesh;
  private count = 0;
  private readonly geometry = new InstancedBufferGeometry();
  private readonly place: InstancedBufferAttribute;
  private readonly look: InstancedBufferAttribute;
  private readonly color: InstancedBufferAttribute;
  private readonly floor: InstancedBufferAttribute;
  private readonly floorAt: (x: number, y: number) => number;

  /** `floorAt` tells the height of the ground at a place. */
  constructor(floorAt: (x: number, y: number) => number) {
    this.floorAt = floorAt;
    const { geometry } = this;
    const quad = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    const attribute = (name: string, size = 4) => {
      const data = new InstancedBufferAttribute(new Float32Array(CAPACITY * size), size);
      data.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, data);
      return data;
    };
    this.place = attribute('aPlace'); // x, z, half length, half width
    this.look = attribute('aLook'); // angle, shape, a, b
    this.color = attribute('aColor');
    this.floor = attribute('aFloor', 1);
    const material = new ShaderMaterial({
      transparent: true,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      vertexShader: /* glsl */ `
        attribute vec4 aPlace;
        attribute vec4 aLook;
        attribute vec4 aColor;
        attribute float aFloor;
        varying vec2 vUv;
        varying vec2 vHalf;
        varying vec3 vLook;
        varying vec4 vColor;
        void main() {
          vec2 local = position.xz * aPlace.zw;
          float c = cos(aLook.x);
          float s = sin(aLook.x);
          vec2 world = aPlace.xy + vec2(local.x * c + local.y * s, -local.x * s + local.y * c);
          gl_Position = projectionMatrix * viewMatrix * vec4(world.x, aFloor + 0.04, world.y, 1.0);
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
        ${NOISE}
        float band(float d, float width) {
          float soft = fwidth(d) * 1.2;
          return 1.0 - smoothstep(width - soft, width + soft, abs(d));
        }
        /** Runs outward with a sharp front, a trail of echoes and fine rays, like a wave in shallow water. */
        float wavefront(float r, float age, float trail) {
          float at = (1.0 - (1.0 - age) * (1.0 - age)) * 0.97;
          float behind = at - r;
          float front = behind < 0.0 ? smoothstep(-0.03, 0.0, behind) : exp(-behind * trail * 2.2);
          float echo = behind > 0.0 ? pow(0.5 + 0.5 * cos(behind * 44.0), 5.0) * exp(-behind * trail) * 0.7 : 0.0;
          float rays = 0.45 + 0.75 * noise(vUv / max(r, 0.001) * 11.0 + r * 3.0);
          return (front + echo) * rays * pow(1.0 - age, 1.2);
        }
        void main() {
          float r = length(vUv);
          float alpha = 0.0;
          // How much the mark hides the ground. Light only adds to it.
          float cover = 1.0;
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
            alpha *= alpha * (1.0 - vLook.y);
            cover = 0.0;
          } else if (vLook.x < 3.5) {
            alpha = wavefront(r, vLook.y, 9.0);
            cover = 0.1;
          } else if (vLook.x > 4.5 && vLook.x < 5.5) {
            vec2 gap = vHalf - abs(p);
            float edge = min(gap.x, gap.y);
            float soft = fwidth(edge) * 1.2;
            alpha = 0.2 + 0.8 * (1.0 - smoothstep(0.05, 0.05 + soft, edge));
          } else if (vLook.x > 8.5) {
            // Cracks run out from the middle in broken lines. vLook.z tells one spot from the next.
            float angle = atan(vUv.y, vUv.x);
            float bend = noise(vUv * 5.0 + vLook.z) * 0.7;
            float ray = abs(fract((angle + bend) * 9.0 / 6.2831853 + vLook.z) - 0.5);
            float width = 0.17 * (1.0 - r) + 0.02;
            alpha = smoothstep(width, width * 0.4, ray * min(1.0, r * 2.4 + 0.12));
            alpha *= smoothstep(1.0, 0.65, r + noise(vUv * 4.0 + vLook.z * 3.0) * 0.4) * (1.0 - vLook.y);
          } else if (vLook.x > 7.5) {
            float n = fbm(vUv * 2.6 + vLook.z);
            alpha = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.9) * (1.0 - vLook.y);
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
              alpha = wavefront(r, vLook.z, 5.0) * smoothstep(0.0, 0.7, side);
              cover = 0.1;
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
            cover = 0.4;
          }
          alpha *= vColor.a;
          if (alpha < 0.004) discard;
          alpha = min(1.0, alpha);
          gl_FragColor = vec4(vColor.rgb * alpha, alpha * cover);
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
    this.floor.setX(i, this.floorAt(x, y));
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
    for (const attribute of [this.place, this.look, this.color, this.floor]) attribute.needsUpdate = true;
  }
}
