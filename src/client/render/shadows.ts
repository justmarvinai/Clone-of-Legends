import { BufferAttribute, type BufferGeometry, type Mesh, type Object3D } from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

/** Triangles that are enough for a shadow, as a share of the model. */
const SHARE = 0.25;
/** How far the outline may move, as a share of the size of the model. */
const TOLERANCE = 0.02;
/** Smaller models are drawn as they are. */
const WORTH_IT = 300;

interface Outline {
  start: number;
  count: number;
}

/**
 * Adds a much simpler set of triangles to a model, behind the full one in the same index. Shadows are drawn with it:
 * they are blurred and lie on the ground, and nobody can tell the difference.
 */
export async function prepareShadow(geometry: BufferGeometry): Promise<void> {
  const { index, userData } = geometry;
  if (!index || index.count < WORTH_IT * 3 || userData.outline) return;
  await MeshoptSimplifier.ready;
  const { position } = geometry.attributes;
  // Corners are stored several times where the paint has a seam. For the shape they are one.
  const places = new Float32Array(position.count * 3);
  const first = new Map<string, number>();
  const same = new Uint32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const at = [position.getX(i), position.getY(i), position.getZ(i)];
    places.set(at, i * 3);
    const key = at.join();
    if (!first.has(key)) first.set(key, i);
    same[i] = first.get(key)!;
  }
  const whole = Uint32Array.from(index.array, (i) => same[i]);
  const target = Math.ceil((index.count * SHARE) / 3) * 3;
  const [simple] = MeshoptSimplifier.simplify(whole, places, 3, target, TOLERANCE);
  if (simple.length === 0) return;
  const all =
    position.count > 65_535
      ? new Uint32Array(index.count + simple.length)
      : new Uint16Array(index.count + simple.length);
  all.set(index.array);
  all.set(simple, index.count);
  geometry.setIndex(new BufferAttribute(all, 1));
  geometry.setDrawRange(0, index.count);
  userData.outline = { start: index.count, count: simple.length } satisfies Outline;
}

/** Lets a thing throw and catch shadows, with the simple shape if there is one. */
export function castShadow(node: Object3D): void {
  node.castShadow = node.receiveShadow = true;
  const { geometry } = node as Mesh;
  const outline = geometry?.userData.outline as Outline | undefined;
  if (!outline) return;
  node.onBeforeShadow = () => geometry.setDrawRange(outline.start, outline.count);
  node.onAfterShadow = () => geometry.setDrawRange(0, outline.start);
}
