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
import { WORLD_LIGHT_PARS, worldLight } from '../light/world.ts';
import { NOISE } from '../noise.glsl.ts';

const CAPACITY = 5000;

export type Rgba = readonly [number, number, number, number];

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  life: number;
  delay?: number;
  from: number;
  to: number;
  color: Rgba;
  fade?: Rgba;
  gravity?: number;
  drag?: number;
  /**
   * 0 soft light, 1 puff of smoke, 2 spark stretched along its flight, 3 straw or splinter,
   * 4 star of light, 5 stone or lump that catches light, 6 tongue of fire.
   */
  shape?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** 1 adds light, 0 covers what is behind. */
  glow?: number;
}

/**
 * All particles of the game in one draw call. The CPU writes a particle once, the GPU moves it.
 * The oldest particles are overwritten when the pool is full.
 */
export class Particles {
  readonly mesh: Mesh;
  private readonly a: InstancedBufferAttribute;
  private readonly b: InstancedBufferAttribute;
  private readonly c: InstancedBufferAttribute;
  private readonly d: InstancedBufferAttribute;
  private readonly e: InstancedBufferAttribute;
  private readonly f: InstancedBufferAttribute;
  private readonly time = { value: 0 };
  private cursor = 0;
  private dirtyFrom = CAPACITY;
  private dirtyTo = 0;

  constructor() {
    const geometry = new InstancedBufferGeometry();
    const quad = new PlaneGeometry(1, 1);
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    const attribute = (name: string, size: number) => {
      const data = new InstancedBufferAttribute(new Float32Array(CAPACITY * size), size);
      data.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, data);
      return data;
    };
    this.a = attribute('aStart', 4); // position, birth
    this.b = attribute('aVelocity', 4); // velocity, life
    this.c = attribute('aSize', 4); // from, to, gravity, drag
    this.d = attribute('aColor', 4);
    this.e = attribute('aFade', 4);
    this.f = attribute('aKind', 3); // shape, glow, random
    geometry.instanceCount = CAPACITY;
    const material = new ShaderMaterial({
      uniforms: { uTime: this.time, ...worldLight },
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        uniform float uTime;
        ${WORLD_LIGHT_PARS}
        attribute vec4 aStart;
        attribute vec4 aVelocity;
        attribute vec4 aSize;
        attribute vec4 aColor;
        attribute vec4 aFade;
        attribute vec3 aKind;
        varying vec2 vUv;
        varying vec4 vColor;
        varying vec3 vKind;
        varying float vAge;
        void main() {
          float seconds = uTime - aStart.w;
          float age = seconds / max(0.001, aVelocity.w);
          if (age < 0.0 || age >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float drag = max(0.001, aSize.w);
          vec3 world = aStart.xyz + aVelocity.xyz * (1.0 - exp(-drag * seconds)) / drag;
          world.y = max(0.03, world.y - 0.5 * aSize.z * seconds * seconds);
          vec4 center = viewMatrix * vec4(world, 1.0);
          float size = mix(aSize.x, aSize.y, 1.0 - (1.0 - age) * (1.0 - age));
          vec2 corner = position.xy * size;
          if (aKind.x > 1.5 && aKind.x < 3.5) {
            vec3 v = aVelocity.xyz * exp(-drag * seconds) - vec3(0.0, aSize.z * seconds, 0.0);
            vec2 flight = (viewMatrix * vec4(v, 0.0)).xy;
            float speed = length(flight);
            vec2 dir = speed > 0.01 ? flight / speed : vec2(0.0, 1.0);
            float spin = aKind.x > 2.5 ? aKind.z * 6.28 + seconds * (aKind.z - 0.5) * 22.0 : 0.0;
            dir = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * dir;
            float stretch = aKind.x > 2.5 ? 4.0 : 1.6 + speed * 0.5;
            corner = dir * position.y * size * stretch + vec2(dir.y, -dir.x) * position.x * size;
          } else if (aKind.x > 5.5) {
            corner *= vec2(0.8, 1.7);
          } else {
            float spin = aKind.z * 6.28 + seconds * (aKind.z - 0.5) * (aKind.x > 4.5 ? 14.0 : 1.4);
            corner = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * corner;
          }
          center.xy += corner;
          gl_Position = projectionMatrix * center;
          vUv = position.xy * 2.0;
          vColor = mix(aColor, aFade, age);
          // Smoke and stones are lit by the world. Sparks bring their own light.
          vec4 field = fieldAt(world.xz);
          vec3 light = skyLight(0.6, field.r) + sunLight(field.r) * 0.55 + uLamp * field.g * (1.0 - field.r) * 0.6;
          vColor.rgb *= mix(light * (0.35 + 0.65 * field.b), vec3(1.0), aKind.y);
          vKind = aKind;
          vAge = age;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec4 vColor;
        varying vec3 vKind;
        varying float vAge;
        ${NOISE}
        void main() {
          float r = length(vUv);
          float alpha;
          vec3 color = vColor.rgb;
          if (vKind.x < 0.5) {
            alpha = pow(max(0.0, 1.0 - r), 1.8);
          } else if (vKind.x < 1.5) {
            float n = fbm(vUv * 1.6 + vKind.z * 31.0 + vAge * 0.5);
            alpha = smoothstep(1.0, 0.35, r + (n - 0.5) * 0.9);
            color *= 0.78 + 0.5 * n + 0.18 * vUv.y;
          } else if (vKind.x > 5.5) {
            // Wide at the foot, pointed at the tip, with an edge that flickers upward. The heart burns brighter.
            float up = vUv.y * 0.5 + 0.5;
            float sway = noise(vec2(vUv.y * 1.6 - vAge * 5.0, vKind.z * 40.0)) - 0.5;
            float width = sqrt(up) * pow(1.0 - up, 0.75) * 1.7;
            float inside = 1.0 - abs(vUv.x + sway * up * 1.1) / max(0.02, width);
            alpha = smoothstep(0.0, 0.45, inside);
            color = mix(color, color * vec3(1.1, 2.1, 1.7), smoothstep(0.45, 1.0, inside) * (1.0 - up));
          } else if (vKind.x > 4.5) {
            float n = fbm(vUv * 1.3 + vKind.z * 57.0);
            alpha = smoothstep(0.06, 0.0, r - 0.62 - 0.3 * n);
            color *= 0.6 + 0.8 * smoothstep(0.9, -0.9, vUv.x - vUv.y + n);
          } else if (vKind.x > 3.5) {
            // Rays of different length around a hot core.
            float angle = atan(vUv.y, vUv.x);
            float rays = 0.45 + 0.35 * sin(angle * 5.0 + vKind.z * 9.0) + 0.2 * sin(angle * 9.0 + vKind.z * 23.0);
            float reach = 1.0 - r / max(0.05, rays);
            alpha = pow(max(0.0, reach), 0.7) + pow(max(0.0, 1.0 - r * 1.5), 2.0) * 1.2;
            alpha = min(alpha, 1.0) * smoothstep(1.0, 0.8, r);
            // The core burns white.
            color = mix(color, vec3(max(color.r, max(color.g, color.b)) * 1.25), pow(max(0.0, 1.0 - r * 2.2), 1.5));
          } else {
            // A spark has a bright head and a thin tail, a splinter is the same at both ends.
            float tail = vKind.x < 2.5 ? 0.35 + 0.65 * smoothstep(-1.0, 0.7, vUv.y) : 1.0;
            alpha = smoothstep(tail, tail * 0.2, abs(vUv.x)) * smoothstep(1.0, 0.5, abs(vUv.y)) * tail;
          }
          alpha *= vColor.a;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(color, 1.0);
          gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha * (1.0 - vKind.y));
        }`,
    });
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
  }

  emit(p: Particle): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % CAPACITY;
    const fade = p.fade ?? [p.color[0], p.color[1], p.color[2], 0];
    this.a.setXYZW(i, p.x, p.y, p.z, this.time.value + (p.delay ?? 0));
    this.b.setXYZW(i, p.vx ?? 0, p.vy ?? 0, p.vz ?? 0, p.life);
    this.c.setXYZW(i, p.from, p.to, p.gravity ?? 0, p.drag ?? 0);
    this.d.setXYZW(i, p.color[0], p.color[1], p.color[2], p.color[3]);
    this.e.setXYZW(i, fade[0], fade[1], fade[2], fade[3]);
    this.f.setXYZ(i, p.shape ?? 0, p.glow ?? 0, Math.random());
    this.dirtyFrom = Math.min(this.dirtyFrom, i);
    this.dirtyTo = Math.max(this.dirtyTo, i + 1);
  }

  update(time: number): void {
    this.time.value = time;
    if (this.dirtyFrom >= this.dirtyTo) return;
    // The renderer empties the list of ranges once it has sent them.
    for (const attribute of [this.a, this.b, this.c, this.d, this.e, this.f]) {
      attribute.addUpdateRange(
        this.dirtyFrom * attribute.itemSize,
        (this.dirtyTo - this.dirtyFrom) * attribute.itemSize,
      );
      attribute.needsUpdate = true;
    }
    this.dirtyFrom = CAPACITY;
    this.dirtyTo = 0;
  }
}
