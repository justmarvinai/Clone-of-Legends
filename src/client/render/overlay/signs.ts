import {
  CanvasTexture,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
} from 'three';
import type { PingKind } from '../../../sim/core/commands.ts';
import { drawSign } from '../../ui/minimap/signs.ts';

const KINDS: readonly PingKind[] = ['look', 'danger', 'coming', 'help', 'missing'];
const CELL = 128;
const CAPACITY = 32;
/** Size on the screen in pixels. */
const SIZE = 52;

/** Signs of pings that hang in the air over the place. Outside of the picture they wait at its edge. */
export class Signs {
  readonly mesh: Mesh;
  private count = 0;
  private readonly geometry = new InstancedBufferGeometry();
  private readonly spot: InstancedBufferAttribute;
  private readonly look: InstancedBufferAttribute;
  private readonly viewport = { value: new Vector2(1, 1) };

  constructor(tones: Record<PingKind, string>) {
    const { geometry } = this;
    const quad = new PlaneGeometry(1, 1);
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    geometry.setAttribute('uv', quad.getAttribute('uv'));
    const attribute = (name: string, size: number) => {
      const data = new InstancedBufferAttribute(new Float32Array(CAPACITY * size), size);
      data.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, data);
      return data;
    };
    this.spot = attribute('aSpot', 3);
    this.look = attribute('aLook', 3); // cell, size, alpha
    const material = new ShaderMaterial({
      uniforms: { uViewport: this.viewport, uAtlas: { value: this.drawAtlas(tones) } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform vec2 uViewport;
        attribute vec3 aSpot;
        attribute vec3 aLook;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          vec4 clip = projectionMatrix * viewMatrix * vec4(aSpot, 1.0);
          vec2 at = clip.xy / max(clip.w, 0.001);
          if (clip.w < 0.0) at = -at * 10.0;
          // The lower edge belongs to the interface.
          vec2 margin = vec2(${(SIZE * 0.8).toFixed(1)}) / uViewport * 2.0;
          at = clamp(at, vec2(-1.0, -0.62) + margin, vec2(1.0) - margin);
          gl_Position = vec4(at + position.xy * aLook.y * ${SIZE.toFixed(1)} / uViewport * 2.0, 0.0, 1.0);
          vUv = vec2((aLook.x + uv.x) / ${KINDS.length.toFixed(1)}, uv.y);
          vAlpha = aLook.z;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          vec4 texel = texture2D(uAtlas, vUv);
          if (texel.a < 0.01) discard;
          gl_FragColor = vec4(texel.rgb, texel.a * vAlpha);
        }`,
    });
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 42;
  }

  private drawAtlas(tones: Record<PingKind, string>): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = CELL * KINDS.length;
    canvas.height = CELL;
    const context = canvas.getContext('2d')!;
    KINDS.forEach((kind, i) => {
      drawSign(context, kind, CELL * (i + 0.5), CELL / 2, CELL * 0.36, tones[kind], 1);
    });
    const texture = new CanvasTexture(canvas);
    texture.anisotropy = 4;
    return texture;
  }

  begin(width: number, height: number): void {
    this.count = 0;
    this.viewport.value.set(width, height);
  }

  add(kind: PingKind, x: number, height: number, y: number, size: number, alpha: number): void {
    if (this.count >= CAPACITY) return;
    const i = this.count++;
    this.spot.setXYZ(i, x, height, -y);
    this.look.setXYZ(i, KINDS.indexOf(kind), size, alpha);
  }

  end(): void {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    this.spot.needsUpdate = this.look.needsUpdate = true;
  }
}
