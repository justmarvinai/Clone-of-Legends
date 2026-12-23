import { InstancedMesh, Matrix4, Object3D } from 'three';
import type { MapDef } from '../../../sim/core/mapdef.ts';
import type { Assets } from '../assets.ts';
import { unitMaterial } from '../units/material.ts';

/** All pieces of scenery, one draw call per kind. */
export function createScenery(map: MapDef, assets: Assets): InstancedMesh[] {
  const kinds = Map.groupBy(map.scenery ?? [], ({ piece }) => piece);
  const place = new Object3D();
  const matrix = new Matrix4();
  return [...kinds].map(([piece, items]) => {
    const { mesh: model, map: paint, normalMap } = assets.model(piece);
    model.updateMatrix();
    const mesh = new InstancedMesh(
      model.geometry,
      unitMaterial({ map: paint, normalMap, world: true }),
      items.length,
    );
    items.forEach(({ x, y, turn, scale }, i) => {
      place.position.set(x, 0, -y);
      place.rotation.y = turn;
      place.scale.setScalar(scale);
      place.updateMatrix();
      mesh.setMatrixAt(i, matrix.multiplyMatrices(place.matrix, model.matrix));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = piece;
    return mesh;
  });
}
