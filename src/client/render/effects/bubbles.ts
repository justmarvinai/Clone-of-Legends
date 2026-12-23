import {
  AdditiveBlending,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
} from 'three';
import type { Rgba } from './particles.ts';

const CAPACITY = 48;

/** Thin shells of light around shielded champions and under umbrellas, in one draw call. */
export class Bubbles {
  readonly mesh: Mesh;
  private count = 0;
  private readonly geometry = new InstancedBufferGeometry();
  private readonly place: InstancedBufferAttribute;
  private readonly look: InstancedBufferAttribute;
  private readonly color: InstancedBufferAttribute;
  private readonly time = { value: 0 };

  constructor() {
    const { geometry } = this;
    const ball = new SphereGeometry(1, 28, 18);
    geometry.index = ball.index;
    geometry.setAttribute('position', ball.getAttribute('position'));
    const attribute = (name: string, size: number) => {
      const data = new InstancedBufferAttribute(new Float32Array(CAPACITY * size), size);
      data.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, data);
      return data;
    };
    this.place = attribute('aPlace', 3);
    this.look = attribute('aLook', 2); // radius, height
    this.color = attribute('aColor', 4);
    const material = new ShaderMaterial({
      uniforms: { uTime: this.time },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aPlace;
        attribute vec2 aLook;
        attribute vec4 aColor;
        varying vec3 vNormalView;
        varying vec3 vEye;
        varying vec3 vLocal;
        varying vec4 vColor;
        void main() {
          vec3 scale = vec3(aLook.x, aLook.y, aLook.x);
          vec4 view = viewMatrix * vec4(position * scale + aPlace, 1.0);
          vNormalView = normalize((viewMatrix * vec4(position / scale, 0.0)).xyz);
          vEye = -normalize(view.xyz);
          vLocal = position;
          vColor = aColor;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vNormalView;
        varying vec3 vEye;
        varying vec3 vLocal;
        varying vec4 vColor;
        void main() {
          if (vLocal.y < 0.0) discard;
          float edge = 1.0 - abs(dot(normalize(vNormalView), normalize(vEye)));
          // Bands of light climb over the shell.
          float band = smoothstep(0.93, 1.0, sin(vLocal.y * 9.0 - uTime * 3.0 + sin(vLocal.x * 5.0) * 0.6));
          float glow = edge * edge * edge * 0.9 + band * edge * 0.35 + 0.03;
          gl_FragColor = vec4(vColor.rgb * glow * vColor.a, 0.0);
        }`,
    });
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 19;
  }

  begin(time: number): void {
    this.count = 0;
    this.time.value = time;
  }

  /** Half a shell that stands on the ground at simulation coordinates. */
  add(x: number, y: number, floor: number, radius: number, height: number, color: Rgba): void {
    if (this.count >= CAPACITY) return;
    const i = this.count++;
    this.place.setXYZ(i, x, floor, -y);
    this.look.setXY(i, radius, height);
    this.color.setXYZW(i, color[0], color[1], color[2], color[3]);
  }

  end(): void {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    for (const attribute of [this.place, this.look, this.color]) attribute.needsUpdate = true;
  }
}
