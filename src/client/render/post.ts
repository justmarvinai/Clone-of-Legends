import {
  AdditiveBlending,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import type { Quality } from './quality.ts';

const LEVELS = 5;

const FULLSCREEN = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** Light that is brighter than the screen, spread a little so that single sparks do not flicker. */
const SHRINK = /* glsl */ `
uniform sampler2D uImage;
uniform vec2 uTexel;
uniform float uFirst;
varying vec2 vUv;
vec3 take(vec2 offset) {
  vec3 c = texture2D(uImage, vUv + offset * uTexel).rgb;
  if (uFirst > 0.5) {
    c = min(c, vec3(24.0));
    float peak = max(c.r, max(c.g, c.b));
    c *= smoothstep(0.85, 2.2, peak);
    c /= 1.0 + max(c.r, max(c.g, c.b)) * 0.25;
  }
  return c;
}
void main() {
  vec3 sum = take(vec2(0.0)) * 4.0;
  sum += take(vec2(-1.0, -1.0)) + take(vec2(1.0, -1.0)) + take(vec2(-1.0, 1.0)) + take(vec2(1.0, 1.0));
  gl_FragColor = vec4(sum / 8.0, 1.0);
}`;

const GROW = /* glsl */ `
uniform sampler2D uImage;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec3 sum = texture2D(uImage, vUv).rgb * 4.0;
  sum += (texture2D(uImage, vUv + vec2(uTexel.x, 0.0)).rgb + texture2D(uImage, vUv - vec2(uTexel.x, 0.0)).rgb
    + texture2D(uImage, vUv + vec2(0.0, uTexel.y)).rgb + texture2D(uImage, vUv - vec2(0.0, uTexel.y)).rgb) * 2.0;
  sum += texture2D(uImage, vUv + uTexel).rgb + texture2D(uImage, vUv - uTexel).rgb
    + texture2D(uImage, vUv + vec2(uTexel.x, -uTexel.y)).rgb + texture2D(uImage, vUv + vec2(-uTexel.x, uTexel.y)).rgb;
  gl_FragColor = vec4(sum / 16.0 * 0.9, 1.0);
}`;

const FINISH = /* glsl */ `
uniform sampler2D uImage;
uniform sampler2D uBloom;
uniform vec2 uTexel;
uniform float uBloomPower;
uniform float uSmooth;
uniform float uSeed;
uniform float uHurt;
varying vec2 vUv;

/** Compresses bright light without bleaching the colours of the paint. */
vec3 toneMap(vec3 color) {
  color *= 1.06;
  float low = min(color.r, min(color.g, color.b));
  color -= low < 0.08 ? low - 6.25 * low * low : 0.04;
  float peak = max(color.r, max(color.g, color.b));
  const float start = 0.72;
  if (peak < start) return color;
  float d = 1.0 - start;
  float squeezed = 1.0 - d * d / (peak + d - start);
  color *= squeezed / peak;
  float bleach = 1.0 - 1.0 / (0.16 * (peak - squeezed) + 1.0);
  return mix(color, vec3(squeezed), bleach);
}
vec3 sceneAt(vec2 uv) { return toneMap(texture2D(uImage, uv).rgb + texture2D(uBloom, uv).rgb * uBloomPower); }
float brightness(vec3 c) { return sqrt(dot(c, vec3(0.3, 0.59, 0.11))); }

void main() {
  vec3 color = sceneAt(vUv);
  if (uSmooth > 0.5) {
    // Softens steps along edges: finds the direction of the edge and averages along it.
    float nw = brightness(sceneAt(vUv + vec2(-0.5, 0.5) * uTexel));
    float ne = brightness(sceneAt(vUv + vec2(0.5, 0.5) * uTexel));
    float sw = brightness(sceneAt(vUv + vec2(-0.5, -0.5) * uTexel));
    float se = brightness(sceneAt(vUv + vec2(0.5, -0.5) * uTexel));
    float mid = brightness(color);
    float low = min(mid, min(min(nw, ne), min(sw, se)));
    float high = max(mid, max(max(nw, ne), max(sw, se)));
    if (high - low > 0.05) {
      vec2 dir = vec2((sw + se) - (nw + ne), (ne + se) - (nw + sw));
      float scale = 1.0 / (min(abs(dir.x), abs(dir.y)) + 0.03);
      dir = clamp(dir * scale, -6.0, 6.0) * uTexel;
      vec3 near = 0.5 * (sceneAt(vUv - dir / 6.0) + sceneAt(vUv + dir / 6.0));
      vec3 wide = near * 0.5 + 0.25 * (sceneAt(vUv - dir * 0.5) + sceneAt(vUv + dir * 0.5));
      float b = brightness(wide);
      color = b < low || b > high ? near : wide;
    }
  }
  // Grading: deep tones lean to violet, bright ones to warm paper.
  float luma = dot(color, vec3(0.3, 0.59, 0.11));
  color = mix(vec3(luma), color, 1.08);
  color += (1.0 - smoothstep(0.0, 0.3, luma)) * vec3(0.010, 0.004, 0.022);
  color *= mix(vec3(1.0), vec3(1.035, 1.0, 0.95), smoothstep(0.35, 0.9, luma));
  color = mix(color, color * color * (3.0 - 2.0 * color), 0.22);
  vec2 q = vUv - 0.5;
  float corner = dot(q, q) * 2.0;
  color *= 1.0 - 0.34 * corner * corner * 2.0;
  color = mix(color, vec3(0.42, 0.02, 0.02), uHurt * smoothstep(0.4, 1.0, corner) * 0.7);
  color = clamp(color, 0.0, 1.0);
  color = mix(color * 12.92, 1.055 * pow(color, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, color));
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uSeed) * 43758.5453) - 0.5;
  gl_FragColor = vec4(color + grain / 255.0, 1.0);
}`;

function pass(
  fragmentShader: string,
  uniforms: Record<string, { value: unknown }>,
  add = false,
): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: FULLSCREEN,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    blending: add ? AdditiveBlending : NoBlending,
    toneMapped: false,
  });
}

/** Turns the bright linear picture of the scene into the final one: glow, tone curve, colours, smooth edges. */
export class Post {
  /** Red edge of the screen while the player is hurt, 0 to 1. */
  readonly hurt = { value: 0 };
  target: WebGLRenderTarget;
  private readonly renderer: WebGLRenderer;
  private readonly chain: WebGLRenderTarget[] = [];
  private readonly quad: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly image = { value: null as Texture | null };
  private readonly texel = { value: new Vector2() };
  private readonly first = { value: 0 };
  private readonly seed = { value: 0 };
  private readonly bloomPower = { value: 0 };
  private readonly smooth = { value: 0 };
  private readonly shrink: ShaderMaterial;
  private readonly grow: ShaderMaterial;
  private readonly finish: ShaderMaterial;
  private bloom = false;

  constructor(renderer: WebGLRenderer) {
    this.renderer = renderer;
    this.target = new WebGLRenderTarget(1, 1);
    const { image, texel, first, seed, bloomPower, smooth, hurt } = this;
    for (let i = 0; i < LEVELS; i++) {
      this.chain.push(
        new WebGLRenderTarget(1, 1, { type: HalfFloatType, format: RGBAFormat, depthBuffer: false }),
      );
    }
    this.shrink = pass(SHRINK, { uImage: image, uTexel: texel, uFirst: first });
    this.grow = pass(GROW, { uImage: image, uTexel: texel }, true);
    this.finish = pass(FINISH, {
      uImage: image,
      uTexel: texel,
      uBloom: { value: this.chain[0].texture },
      uBloomPower: bloomPower,
      uSmooth: smooth,
      uSeed: seed,
      uHurt: hurt,
    });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.finish);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  configure(width: number, height: number, quality: Quality): void {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (this.target.samples !== quality.samples || this.target.width === 1) {
      this.target.dispose();
      this.target = new WebGLRenderTarget(w, h, {
        type: HalfFloatType,
        format: RGBAFormat,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
        samples: quality.samples,
      });
    } else this.target.setSize(w, h);
    this.bloom = quality.bloom;
    this.bloomPower.value = quality.bloom ? 0.5 : 0;
    this.smooth.value = quality.samples === 0 ? 1 : 0;
    this.chain.forEach((level, i) => {
      const share = 2 ** (i + 1);
      level.setSize(Math.max(1, Math.round(w / share)), Math.max(1, Math.round(h / share)));
    });
  }

  private draw(material: ShaderMaterial, source: WebGLRenderTarget, into: WebGLRenderTarget | null): void {
    this.quad.material = material;
    this.image.value = source.texture;
    this.texel.value.set(1 / source.width, 1 / source.height);
    this.renderer.setRenderTarget(into);
    this.renderer.render(this.scene, this.camera);
  }

  /** Reads `target` and draws onto the canvas. */
  render(): void {
    const { renderer, chain } = this;
    const { autoClear } = renderer;
    renderer.autoClear = false;
    if (this.bloom) {
      for (let i = 0; i < chain.length; i++) {
        this.first.value = i === 0 ? 1 : 0;
        this.draw(this.shrink, i === 0 ? this.target : chain[i - 1], chain[i]);
      }
      for (let i = chain.length - 1; i > 0; i--) this.draw(this.grow, chain[i], chain[i - 1]);
    }
    this.seed.value = (this.seed.value + 0.37) % 10;
    this.draw(this.finish, this.target, null);
    renderer.autoClear = autoClear;
  }

  /** Compiles all passes ahead of time. */
  materials(): ShaderMaterial[] {
    return [this.shrink, this.grow, this.finish];
  }

  dispose(): void {
    this.target.dispose();
    for (const level of this.chain) level.dispose();
    for (const material of this.materials()) material.dispose();
  }
}
