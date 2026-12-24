import { type Group, InstancedMesh, type Mesh, type MeshLambertMaterial, type Scene } from 'three';
import type { MapDef, Scenery } from '../../../sim/core/mapdef.ts';
import type { MatchView } from '../../../worker/protocol.ts';
import type { Assets } from '../assets.ts';
import type { CameraRig } from '../camera.ts';
import { createCliffs } from './cliffs.ts';
import { DRESS_ASSETS, dressRocks } from './dress.ts';
import { LightField, type Watcher } from './field.ts';
import { cliffMaterial, createGround, GROUND_TEXTURES } from './ground.ts';
import { Land } from './land.ts';
import { createPlants } from './plants.ts';
import { SAIL_ASSET, Sails } from './sails.ts';
import { Scatter } from './scatter.ts';
import { Splat } from './splat.ts';
import { windTime } from './wind.ts';

/** Everything the landscape of a map needs from the server. */
export function worldFiles(map: MapDef): string[] {
  const pieces = (map.scenery ?? []).map(({ piece }) => piece);
  return [
    ...GROUND_TEXTURES,
    ...(map.carve ? DRESS_ASSETS : []),
    ...(pieces.includes('windmill') ? [SAIL_ASSET] : []),
    ...pieces,
  ];
}

/** Everything of a map that is not a unit: light, ground, rock, scenery, plants. */
export class WorldView {
  readonly field: LightField;
  readonly land: Land;
  private readonly scene: Scene;
  private readonly map: MapDef;
  private readonly splat: Splat;
  private readonly ground: Mesh;
  private readonly cliffs: Group;
  private readonly rock: MeshLambertMaterial;
  private readonly scatter: Scatter;
  private readonly sails: Sails;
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
      ...map.spawns
        .filter(({ def }) => /^(tower|beacon|daywell)/.test(def))
        .map(({ x, y }) => ({ x, y, power: 0.75 })),
    ];
    this.land = new Land(map);
    this.field = new LightField(map, this.land.terrain, lamps);
    this.splat = new Splat(map, this.land.terrain);
    this.ground = createGround(map, assets, this.splat);
    this.rock = cliffMaterial(map, assets);
    this.cliffs = createCliffs(this.land, this.rock);
    const pieces: Scenery[] = (map.scenery ?? []).map((item) => ({
      ...item,
      height: this.land.heightAt(item.x, item.y),
    }));
    this.scatter = new Scatter([...pieces, ...dressRocks(map, this.land)], assets);
    this.sails = new Sails(
      pieces.filter(({ piece }) => piece === 'windmill'),
      assets,
    );
    this.plants = createPlants(map, this.splat, this.land, density);
    scene.add(this.ground, this.cliffs, this.plants, this.sails.group, ...this.scatter.meshes);
  }

  /** News about the match: how far the light reaches and what the team sees. */
  follow(view: MatchView): void {
    this.field.follow(view);
  }

  update(dt: number, rig: CameraRig, watchers: Iterable<Watcher>): void {
    this.field.update(dt, watchers);
    this.scatter.update(rig);
    this.sails.update(windTime.value, rig);
  }

  setDensity(density: number): void {
    if (density === this.density) return;
    this.density = density;
    this.removePlants();
    this.plants = createPlants(this.map, this.splat, this.land, density);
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
    for (const mesh of this.cliffs.children) (mesh as Mesh).geometry.dispose();
    this.ground.geometry.dispose();
    (this.ground.material as MeshLambertMaterial).dispose();
    this.rock.dispose();
    this.scatter.dispose();
    this.sails.dispose();
    this.field.dispose();
    this.splat.dispose();
  }
}
