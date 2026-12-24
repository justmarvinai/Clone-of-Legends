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
import { FLAG } from '../../../worker/protocol.ts';
import type { UnitActor } from '../units/views.ts';

const CAPACITY = 128;
/** Highest level, and the side of the field that shows it in pixels. */
const LEVELS = 18;
const BADGE = 19;
const ALLY = [0.29, 0.62, 0.95];
const ENEMY = [0.92, 0.27, 0.2];
const SELF = [0.45, 0.8, 0.42];

/** One field per level with its number, white on black. */
function drawLevels(): CanvasTexture {
  const cell = 64;
  const canvas = document.createElement('canvas');
  canvas.width = cell * LEVELS;
  canvas.height = cell;
  const context = canvas.getContext('2d')!;
  context.fillRect(0, 0, canvas.width, cell);
  context.font = `700 ${cell * 0.72}px Grenze, serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#fff';
  for (let i = 0; i < LEVELS; i++) context.fillText(`${i + 1}`, cell * (i + 0.5), cell * 0.54);
  return new CanvasTexture(canvas);
}

/** Health bars, drawn over the scene in one call and always the same size in pixels. */
export class Bars {
  readonly mesh: Mesh;
  private readonly geometry = new InstancedBufferGeometry();
  private readonly anchor: InstancedBufferAttribute;
  private readonly values: InstancedBufferAttribute;
  private readonly extra: InstancedBufferAttribute;
  private readonly color: InstancedBufferAttribute;
  private readonly viewport = { value: new Vector2(1, 1) };

  constructor() {
    const { geometry } = this;
    const quad = new PlaneGeometry(1, 1);
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    const attribute = (name: string, size: number) => {
      const data = new InstancedBufferAttribute(new Float32Array(CAPACITY * size), size);
      data.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, data);
      return data;
    };
    this.anchor = attribute('aAnchor', 4); // position, width in pixels
    this.values = attribute('aValues', 4); // health, trailing, shield, mana (shares)
    this.extra = attribute('aExtra', 4); // health per share, height, has mana, level
    this.color = attribute('aColor', 3);
    const material = new ShaderMaterial({
      uniforms: { uViewport: this.viewport, uLevels: { value: drawLevels() } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform vec2 uViewport;
        attribute vec4 aAnchor;
        attribute vec4 aValues;
        attribute vec4 aExtra;
        attribute vec3 aColor;
        varying vec2 vPixel;
        varying vec2 vSize;
        varying vec4 vValues;
        varying vec4 vExtra;
        varying vec3 vColor;
        void main() {
          vec4 clip = projectionMatrix * viewMatrix * vec4(aAnchor.xyz, 1.0);
          vSize = vec2(aAnchor.w, aExtra.y);
          // Whole pixels keep the thin lines crisp.
          vec2 screen = floor((clip.xy / clip.w * 0.5 + 0.5) * uViewport) + 0.5;
          screen += position.xy * vSize + vec2(0.0, vSize.y * 0.5);
          gl_Position = vec4((screen / uViewport * 2.0 - 1.0) * clip.w, clip.z, clip.w);
          vPixel = (position.xy + 0.5) * vSize;
          vValues = aValues;
          vExtra = aExtra;
          vColor = aColor;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uLevels;
        varying vec2 vPixel;
        varying vec2 vSize;
        varying vec4 vValues;
        varying vec4 vExtra;
        varying vec3 vColor;
        void main() {
          if (vExtra.w > 0.5) {
            // The level stands in a dark field left of the bar.
            float side = ${BADGE.toFixed(1)};
            if (vPixel.x < side) {
              vec2 at = vec2(vPixel.x, vPixel.y + (side - vSize.y) * 0.5) / side;
              float digit = texture2D(uLevels, vec2((vExtra.w - 1.0 + at.x) / ${LEVELS.toFixed(1)}, at.y)).r;
              gl_FragColor = vec4(mix(vec3(0.045, 0.04, 0.06), vec3(1.0, 0.93, 0.78), digit), 0.94);
              return;
            }
          }
          float shift = vExtra.w > 0.5 ? ${(BADGE - 1).toFixed(1)} : 0.0;
          vec2 inner = vPixel - vec2(shift + 2.0, 2.0);
          vec2 area = vSize - vec2(shift + 4.0, 4.0);
          vec3 color = vec3(0.045, 0.04, 0.06);
          float alpha = 0.86;
          if (inner.x >= 0.0 && inner.y >= 0.0 && inner.x < area.x && inner.y < area.y) {
            float manaHeight = vExtra.z > 0.5 ? 4.0 : 0.0;
            float x = inner.x / area.x;
            if (inner.y < manaHeight - 1.0) {
              color = x < vValues.w ? vec3(0.36, 0.55, 0.92) : vec3(0.1, 0.12, 0.2);
            } else if (inner.y >= manaHeight) {
              float h = (inner.y - manaHeight) / (area.y - manaHeight);
              color = vec3(0.13, 0.12, 0.15);
              if (x < vValues.y) color = vec3(0.98, 0.88, 0.7);
              if (x < vValues.x) color = vColor * (0.74 + 0.42 * h);
              else if (x < vValues.x + vValues.z) color = vec3(0.86, 0.88, 0.92);
              float notch = fract(x * vExtra.x / 100.0) * 100.0 / vExtra.x * area.x;
              if (x < vValues.x + vValues.z && notch < 1.0 && inner.x > 1.0 && vExtra.x < 2600.0) color *= 0.42;
            }
            alpha = 1.0;
          }
          // Colors above are meant as they appear on screen, so no conversion follows.
          gl_FragColor = vec4(color, alpha);
        }`,
    });
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 40;
  }

  update(actors: ReadonlyMap<number, UnitActor>, player: number, width: number, height: number): void {
    this.viewport.value.set(width, height);
    let i = 0;
    const playerTeam = actors.get(player)?.view.team ?? 0;
    // What matters most is drawn last: champions over minions, the own bar over everything.
    for (let layer = 0; layer < 3; layer++) {
      for (const actor of actors.values()) {
        const { view, def } = actor;
        const champion = def.kind === 'champion';
        if (layer !== (actor.id === player ? 2 : champion ? 1 : 0)) continue;
        if (!actor.model.root.visible || (view.flags & FLAG.alive) === 0 || i >= CAPACITY) continue;
        const small = def.radius < 0.6;
        const giant = def.radius > 1.8 && def.kind !== 'structure';
        const pool = Math.max(1, view.maxHealth);
        // Things with a single life only show a bar while it runs out, for example a barrow under somebody's feet.
        if (def.kind === 'ward' && pool === 1 && view.health >= pool) continue;
        const total = Math.max(1, (view.health + view.shield) / pool);
        this.anchor.setXYZW(
          i,
          view.x,
          def.height + 0.35 + view.lift + actor.floor,
          -view.y,
          champion ? 104 + BADGE : small ? 48 : giant ? 170 : 76,
        );
        this.values.setXYZW(
          i,
          view.health / pool / total,
          actor.trailingHealth / pool / total,
          view.shield / pool / total,
          view.maxMana > 0 ? view.mana / view.maxMana : 0,
        );
        this.extra.setXYZW(
          i,
          pool * total,
          champion ? 17 : small ? 8 : giant ? 14 : 11,
          view.maxMana > 0 ? 1 : 0,
          champion ? Math.min(LEVELS, view.level) : 0,
        );
        const color = actor.id === player ? SELF : view.team === playerTeam ? ALLY : ENEMY;
        this.color.setXYZ(i, color[0], color[1], color[2]);
        i++;
      }
    }
    this.geometry.instanceCount = i;
    this.mesh.visible = i > 0;
    for (const attribute of [this.anchor, this.values, this.extra, this.color]) attribute.needsUpdate = true;
  }
}
