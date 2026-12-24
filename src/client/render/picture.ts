import { content, rivalOf } from '../../content/index.ts';
import { SIGHT } from '../../sim/core/constants.ts';
import type { MapDef } from '../../sim/core/mapdef.ts';
import { FLAG } from '../../worker/protocol.ts';
import type { SnapshotBuffer } from '../game/snapshots.ts';
import { Assets } from './assets.ts';
import { CameraRig, type ScrollInput } from './camera.ts';
import { EffectDirector } from './effects/director.ts';
import { STAND_ASSETS } from './effects/stands.ts';
import { Bars } from './overlay/bars.ts';
import { QUALITY, type QualityLevel } from './quality.ts';
import { Stage } from './stage.ts';
import { assetOf, UnitActors, unitFiles } from './units/views.ts';
import { viewer } from './viewer.ts';
import type { Watcher } from './world/field.ts';
import { windTime } from './world/wind.ts';
import { WorldView, worldFiles } from './world/world.ts';

const defOf = (id: string) => content.units.find((def) => def.id === id)!;

const mapOf = (id: string) => content.maps.find((map) => map.id === id)!;

/** Units that come in great numbers and share one draw call per kind. */
function crowdsOf({ waves, match }: MapDef): Set<string> {
  const packs = Object.values(match?.rules.camps ?? {}).filter(({ units }) => units.length > 1);
  const ids = [
    ...(waves?.units ?? []).flat(),
    ...(waves?.siege?.units ?? []),
    ...(waves?.elite ?? []),
    ...packs.flatMap(({ units }) => units.map(({ def }) => def)),
  ];
  return new Set(ids.map((id) => assetOf(defOf(id))));
}

/** Things a champion puts on the field, such as the lamps of Oona. */
const helpersOf = (champion: string) =>
  content.units
    .filter(({ id, kind }) => kind === 'ward' && id.startsWith(`${champion}.`))
    .map(({ id }) => id);

function filesOf(map: MapDef, champion: string): Set<string> {
  const single = map.match
    ? content.units.filter(({ kind }) => kind !== 'training').map(({ id }) => id)
    : [
        champion,
        ...helpersOf(champion),
        ...map.spawns.map(({ def }) => def),
        ...(map.rival ? [rivalOf(champion)] : []),
      ];
  return new Set([
    ...worldFiles(map),
    ...STAND_ASSETS,
    ...single.flatMap((id) => unitFiles(defOf(id))),
    ...crowdsOf(map),
  ]);
}

/** The visible side of a match: world, figures, effects, bars and the camera that looks at them. */
export class Picture {
  readonly stage: Stage;
  readonly rig: CameraRig;
  readonly world: WorldView;
  readonly actors: UnitActors;
  readonly effects: EffectDirector;
  private readonly bars = new Bars();
  private readonly watchers: Watcher[] = [];
  private readonly probe = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement, mapId: string, assets: Assets, quality: QualityLevel) {
    const map = mapOf(mapId);
    this.stage = new Stage(canvas);
    this.rig = new CameraRig(map.width, map.height);
    this.rig.centerOn(map.start.x, map.start.y);
    this.world = new WorldView(this.stage.scene, map, assets, QUALITY[quality].plants);
    this.actors = new UnitActors(this.stage.scene, assets, this.rig, this.world.land, crowdsOf(map));
    this.effects = new EffectDirector(
      this.stage.scene,
      this.stage.overlay,
      assets,
      this.actors,
      this.rig,
      this.world.land,
    );
    this.stage.overlay.add(this.bars.mesh);
  }

  /** Loads every file a match can show, so that nothing is missing later. */
  static async fetch(
    { map, champion }: { map: string; champion: string },
    onProgress: (share: number) => void,
  ): Promise<Assets> {
    const assets = new Assets();
    await assets.load(filesOf(mapOf(map), champion), onProgress);
    return assets;
  }

  /** Through whose eyes the match is seen. */
  setViewer(player: number, team: 0 | 1): void {
    this.effects.player = player;
    viewer.team = team;
  }

  setQuality(level: QualityLevel, dynamic: boolean): void {
    this.stage.setQuality(level, dynamic);
    this.world.setDensity(QUALITY[level].plants);
  }

  resize(width: number, height: number): void {
    this.stage.resize(width, height);
    this.rig.resize(width, height);
  }

  /** Draws hidden frames until every figure of the first snapshot and all shaders are on the graphics card. */
  async warmUp(snapshots: SnapshotBuffer): Promise<void> {
    this.advance(snapshots, 0, 0, 0, null);
    this.effects.finish();
    await this.stage.warmUp(this.rig);
  }

  /** Moves everything to the state of this frame. Aim marks may follow before `render`. */
  advance(
    snapshots: SnapshotBuffer,
    dt: number,
    time: number,
    player: number,
    scroll: ScrollInput | null,
  ): void {
    const { stage, rig, world, actors, effects } = this;
    windTime.value = time;
    if (scroll) rig.update(dt, snapshots.units.get(player), scroll, stage.width, stage.height);
    this.watchers.length = 0;
    for (const view of snapshots.units.values()) {
      if (view.team !== viewer.team || !(view.flags & FLAG.alive)) continue;
      this.watchers.push({ x: view.x, y: view.y, sight: SIGHT[content.units[view.def].kind] });
    }
    if (rig.guide) this.watchers.push({ ...rig.guide, sight: SIGHT.structure });
    world.update(dt, rig, this.watchers);
    actors.update(snapshots.units, dt, time);
    effects.update(snapshots, dt, time, stage.width, stage.height);
    stage.post.hurt.value = effects.hurt;
  }

  render(player: number): void {
    const { stage, actors, effects, bars, rig } = this;
    effects.finish();
    bars.update(actors.actors, player, stage.width, stage.height);
    stage.render(rig);
  }

  /** Ground point and enemy under the mouse. Units are tested at several heights, as they stand upright. */
  pick(pointerX: number, pointerY: number, cursor: { x: number; y: number }, championsOnly = false): void {
    const { rig, stage, probe, actors } = this;
    rig.pick(pointerX, pointerY, stage.width, stage.height, 0, cursor);
    let best = 0;
    let bestGap = Infinity;
    for (const actor of actors.actors.values()) {
      const { view, def, model } = actor;
      if (view.team === viewer.team || !(view.flags & FLAG.alive) || !actor.seen || !model.root.visible)
        continue;
      if (championsOnly && def.kind !== 'champion') continue;
      for (const share of [0.05, 0.35, 0.65, 0.95]) {
        rig.pick(pointerX, pointerY, stage.width, stage.height, def.height * share, probe);
        const gap = Math.hypot(probe.x - view.x, probe.y - view.y) - def.radius;
        if (gap < 0.35 && gap < bestGap) {
          bestGap = gap;
          best = actor.id;
        }
      }
    }
    actors.hovered = best;
  }

  dispose(): void {
    this.world.dispose();
    this.stage.dispose();
  }
}
