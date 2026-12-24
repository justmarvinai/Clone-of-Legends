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

const GLYPHS = '0123456789+!';
const CELL = 96;
const CAPACITY = 512;
const LIFE = 0.95;

export type NumberStyle = 'physical' | 'magic' | 'true' | 'heal' | 'taken' | 'crit' | 'gold';

const STYLES: Record<NumberStyle, { color: [number, number, number]; size: number }> = {
  physical: { color: [1, 0.72, 0.36], size: 23 },
  magic: { color: [0.62, 0.72, 1], size: 23 },
  true: { color: [1, 1, 1], size: 23 },
  heal: { color: [0.5, 0.92, 0.5], size: 21 },
  taken: { color: [1, 0.36, 0.3], size: 21 },
  crit: { color: [1, 0.86, 0.3], size: 34 },
  gold: { color: [1, 0.8, 0.25], size: 20 },
};

/** Sideways drift of numbers that follow each other closely. */
const FAN = [0.6, -0.8, 1.8, -2, 3, -3.2];

/** Damage numbers. Each digit is one instance, the flight happens on the GPU. */
export class Numbers {
  readonly mesh: Mesh;
  private readonly spot: InstancedBufferAttribute;
  private readonly glyph: InstancedBufferAttribute;
  private readonly color: InstancedBufferAttribute;
  private readonly time = { value: 0 };
  private readonly viewport = { value: new Vector2(1, 1) };
  private readonly widths: number[] = [];
  private cursor = 0;
  private lane = 0;
  private shownAt = -1;

  constructor() {
    const geometry = new InstancedBufferGeometry();
    const quad = new PlaneGeometry(1, 1);
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    geometry.setAttribute('uv', quad.getAttribute('uv'));
    const attribute = (name: string, fill: number) => {
      const data = new InstancedBufferAttribute(new Float32Array(CAPACITY * 4).fill(fill), 4);
      data.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, data);
      return data;
    };
    this.spot = attribute('aSpot', -100); // position, birth
    this.glyph = attribute('aGlyph', 0); // index, offset in pixels, size, drift
    this.color = attribute('aColor', 1);
    const material = new ShaderMaterial({
      uniforms: { uTime: this.time, uViewport: this.viewport, uAtlas: { value: this.drawAtlas() } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform vec2 uViewport;
        attribute vec4 aSpot;
        attribute vec4 aGlyph;
        attribute vec4 aColor;
        varying vec2 vUv;
        varying vec4 vColor;
        void main() {
          float age = (uTime - aSpot.w) / ${LIFE.toFixed(2)};
          if (age < 0.0 || age >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec4 clip = projectionMatrix * viewMatrix * vec4(aSpot.xyz, 1.0);
          float pop = 1.0 + 0.75 * exp(-age * 16.0);
          float rise = 1.0 - pow(1.0 - age, 3.0);
          vec2 pixels = vec2(aGlyph.y * pop, 0.0) + position.xy * aGlyph.z * 1.5 * pop;
          pixels += vec2(aGlyph.w * rise * 34.0, rise * 46.0 - age * age * 20.0);
          gl_Position = clip + vec4(pixels / uViewport * 2.0 * clip.w, 0.0, 0.0);
          vUv = vec2((aGlyph.x + uv.x) / ${GLYPHS.length.toFixed(1)}, uv.y);
          vColor = vec4(aColor.rgb, smoothstep(1.0, 0.62, age));
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas;
        varying vec2 vUv;
        varying vec4 vColor;
        void main() {
          vec4 texel = texture2D(uAtlas, vUv);
          if (texel.a < 0.01) discard;
          gl_FragColor = vec4(mix(vec3(0.05, 0.03, 0.05), vColor.rgb, texel.r), texel.a * vColor.a);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 41;
  }

  /** White digits with a dark outline: red carries the fill, alpha the whole shape. */
  private drawAtlas(): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = CELL * GLYPHS.length;
    canvas.height = CELL;
    const context = canvas.getContext('2d')!;
    context.font = `700 ${CELL * 0.68}px Grenze, serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    for (let i = 0; i < GLYPHS.length; i++) {
      const x = CELL * (i + 0.5);
      context.lineWidth = CELL * 0.12;
      context.strokeStyle = '#000';
      context.strokeText(GLYPHS[i], x, CELL * 0.53);
      context.fillStyle = '#fff';
      context.fillText(GLYPHS[i], x, CELL * 0.53);
      this.widths.push(context.measureText(GLYPHS[i]).width / (CELL * 0.68));
    }
    const texture = new CanvasTexture(canvas);
    texture.anisotropy = 4;
    return texture;
  }

  show(x: number, height: number, y: number, amount: number, style: NumberStyle): void {
    const rounded = Math.max(1, Math.round(amount));
    const text = `${style === 'heal' || style === 'gold' ? '+' : ''}${rounded}${style === 'crit' ? '!' : ''}`;
    const { color, size: base } = STYLES[style];
    const size = base * Math.min(1.5, 0.86 + rounded / 700);
    let width = 0;
    for (const letter of text) width += this.widths[GLYPHS.indexOf(letter)] * size;
    // Numbers that appear together fan out, so that each stays readable.
    const now = this.time.value;
    this.lane = now - this.shownAt > 0.45 ? 0 : (this.lane + 1) % FAN.length;
    this.shownAt = now;
    const drift = FAN[this.lane] * (style === 'taken' ? -1 : 1);
    let pen = -width / 2;
    for (const letter of text) {
      const index = GLYPHS.indexOf(letter);
      const advance = this.widths[index] * size;
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % CAPACITY;
      this.spot.setXYZW(i, x, height, -y, this.time.value);
      this.glyph.setXYZW(i, index, pen + advance / 2, size, drift);
      this.color.setXYZW(i, color[0], color[1], color[2], 1);
      pen += advance;
    }
    for (const attribute of [this.spot, this.glyph, this.color]) attribute.needsUpdate = true;
  }

  update(time: number, width: number, height: number): void {
    this.time.value = time;
    this.viewport.value.set(width, height);
  }
}
