import {
  BufferAttribute,
  type BufferGeometry,
  Color,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface UnitMaterial extends MeshLambertMaterial {
  /** 0 to 1, whitens the whole figure for a moment after a hit. */
  flash: { value: number };
  /** Strength of the coloured rim while hovered. */
  hover: { value: number };
}

/** Vertex-coloured material with a soft rim light, one per unit so that each can flash on its own. */
export function unitMaterial(): UnitMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true }) as UnitMaterial;
  material.flash = { value: 0 };
  material.hover = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFlash = material.flash;
    shader.uniforms.uHover = material.hover;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFlash;\nuniform float uHover;')
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        float facing = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        float rim = pow(facing, 2.6);
        outgoingLight += rim * vec3(0.55, 0.48, 0.38) * 0.7;
        outgoingLight += (0.25 + rim * 2.4) * uHover * vec3(1.0, 0.22, 0.12);
        outgoingLight = mix(outgoingLight, vec3(1.7, 1.6, 1.45), uFlash * 0.75);
        #include <opaque_fragment>`,
      );
  };
  return material;
}

/** Colours a shape from bottom to top, which reads as painted light at game distance. */
export function paint<T extends BufferGeometry>(geometry: T, low: number, high = low): T {
  const position = geometry.getAttribute('position');
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < position.count; i++) {
    min = Math.min(min, position.getY(i));
    max = Math.max(max, position.getY(i));
  }
  const a = new Color(low);
  const b = new Color(high);
  const mixed = new Color();
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const t = max > min ? (position.getY(i) - min) / (max - min) : 1;
    mixed.lerpColors(a, b, t).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.deleteAttribute('uv');
  return geometry;
}

/** Joins painted shapes into one mesh. */
export function solid(shapes: BufferGeometry[], material: MeshLambertMaterial): Mesh {
  const flat = shapes.map((shape) => (shape.index ? shape.toNonIndexed() : shape));
  const mesh = new Mesh(mergeGeometries(flat), material);
  mesh.castShadow = true;
  return mesh;
}

export function joint(parent: Object3D, x: number, y: number, z: number): Object3D {
  const node = new Object3D();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

const UP = new Vector3(0, 1, 0);
const span = new Vector3();
const turn = new Quaternion();

/** Stretches a limb of unit length (pointing up) between two points of the same parent. */
export function stretch(limb: Object3D, from: Vector3, to: Vector3): void {
  span.subVectors(to, from);
  const length = span.length();
  limb.position.copy(from);
  limb.quaternion.copy(turn.setFromUnitVectors(UP, span.divideScalar(length || 1)));
  limb.scale.set(1, length, 1);
}

/** Moves `value` toward `goal`, equally fast at every frame rate. */
export function ease(value: number, goal: number, speed: number, dt: number): number {
  return value + (goal - value) * (1 - Math.exp(-speed * dt));
}

/** Damped spring for things that wobble. */
export class Spring {
  value = 0;
  speed = 0;
  private readonly stiffness: number;
  private readonly damping: number;

  constructor(stiffness: number, damping: number) {
    this.stiffness = stiffness;
    this.damping = damping;
  }

  kick(amount: number): void {
    this.speed += amount;
  }

  update(dt: number): number {
    // Two half steps keep it stable at low frame rates.
    for (let i = 0; i < 2; i++) {
      this.speed += (-this.stiffness * this.value - this.damping * this.speed) * (dt / 2);
      this.value += this.speed * (dt / 2);
    }
    return this.value;
  }
}
