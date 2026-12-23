import { type Group, InstancedMesh, type Mesh, type Scene } from 'three';
import type { MapDef } from '../../../sim/core/mapdef.ts';
import type { MatchView } from '../../../worker/protocol.ts';
import type { Assets } from '../assets.ts';
import { LightField } from './field.ts';
import { createGround } from './ground.ts';
import { createPlants } from './plants.ts';
import { createScenery } from './scenery.ts';
import { Splat } from './splat.ts';

/** Everything of a map that is not a unit: light, ground, scenery, plants. */
export class WorldView {
  readonly field: LightField;
  private readonly scene: Scene;
  private readonly map: MapDef;
  private readonly splat: Splat;
  private readonly ground: Mesh;
  private readonly scenery: InstancedMesh[];
  private plants: Group;
  private density: number;

  constructor(scene: Scene, map: MapDef, assets: Assets, density: number) {
    this.scene = scene;
    this.map = map;
    this.density = density;
    const lamps = [
      ...(map.scenery ?? [])
        .filter(({ piece }) => piece.startsWith('lamp'))
        .map(({ x, y }) => ({ x, y, power: 1 })),
      ...map.spawns.filter(({ def }) => def.startsWith('tower')).map(({ x, y }) => ({ x, y, power: 0.75 })),
    ];
    this.field = new LightField(map, lamps);
    this.splat = new Splat(map);
    this.ground = createGround(map, assets, this.splat);
    this.scenery = createScenery(map, assets);
    this.plants = createPlants(map, this.splat, density);
    scene.add(this.ground, this.plants, ...this.scenery);
  }

  /** News about the match: how far the light reaches, what the team sees, which structures stand. */
  follow(view: MatchView): void {
    this.field.follow(view);
  }

  setDensity(density: number): void {
    if (density === this.density) return;
    this.density = density;
    this.removePlants();
    this.plants = createPlants(this.map, this.splat, density);
    this.scene.add(this.plants);
  }

  private removePlants(): void {
    this.scene.remove(this.plants);
    for (const mesh of this.plants.children) {
      if (!(mesh instanceof InstancedMesh)) continue;
      mesh.geometry.dispose();
      mesh.dispose();
    }
  }

  dispose(): void {
    this.removePlants();
    this.field.dispose();
    this.splat.texture.dispose();
  }
}
