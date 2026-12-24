import type { Mesh, Object3D } from 'three';

interface Outline {
  start: number;
  count: number;
}

/** The simple shape for the shadow lies behind the full one in the same index, see tools/forge/outline.ts. */
export function hideOutline({ geometry }: Mesh): void {
  const outline = geometry.userData.outline as Outline | undefined;
  if (outline) geometry.setDrawRange(0, outline.start);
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
