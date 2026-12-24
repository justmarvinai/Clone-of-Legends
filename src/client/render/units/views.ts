import type { Scene } from 'three';
import { content } from '../../../content/index.ts';
import type { UnitDef } from '../../../sim/core/defs.ts';
import { FLAG, type UnitView } from '../../../worker/protocol.ts';
import type { Assets } from '../assets.ts';
import type { CameraRig } from '../camera.ts';
import { ease } from '../motion.ts';
import type { Land } from '../world/land.ts';
import { Crowd, PuppetModel } from './crowd.ts';
import { FigureModel } from './figure.ts';
import { lookOf } from './looks.ts';
import type { UnitModel } from './model.ts';
import { PropModel } from './prop.ts';
import { StructureModel } from './structure.ts';

/** Seconds a fallen figure lies before it dissolves. */
const REST = 1.1;
/** Large monsters take longer to come down. */
const GIANT_REST = 3;
/** Seconds without news after which a unit is forgotten. Champions and structures are remembered. */
const FORGET = 4;
/** Figures this far outside of the picture still move, so that nobody pops into it. */
const EDGE = 4;
/** How much of a unit in stealth its own side still sees. */
const STEALTH = 0.5;

export interface UnitActor {
  id: number;
  def: UnitDef;
  model: UnitModel;
  view: UnitView;
  /** Health shown by the pale part of the bar, catching up with the real value. */
  trailingHealth: number;
  lastX: number;
  lastY: number;
  speed: number;
  /** It moves against the direction it looks in. */
  backwards: boolean;
  /** Height of the ground it stands on. */
  floor: number;
  /** The team sees this unit right now. */
  seen: boolean;
  /** Close enough to the picture to be drawn. */
  near: boolean;
  missing: number;
  fallen: number;
  /** Seconds the weapon keeps leaving light behind. */
  swing: number;
}

/** Name of the model file of a unit. */
export function assetOf(def: UnitDef): string {
  return (def.look ?? def.id).replaceAll('.', '_');
}

/** What is left of a fallen structure. Beacons only go dark. */
function ruinOf(def: UnitDef): string | null {
  const [kind, side] = assetOf(def).split('_');
  return kind === 'tower' ? `ruin_${side}` : null;
}

/** Every model file a unit can need. */
export function unitFiles(def: UnitDef): string[] {
  const ruin = def.kind === 'structure' ? ruinOf(def) : null;
  return ruin ? [assetOf(def), ruin] : [assetOf(def)];
}

/** Keeps one figure per known unit. */
export class UnitActors {
  readonly actors = new Map<number, UnitActor>();
  hovered = 0;
  private readonly scene: Scene;
  private readonly assets: Assets;
  private readonly rig: CameraRig;
  private readonly land: Land;
  private readonly crowds = new Map<string, Crowd>();
  /** Figures of fallen monsters and Lanterns, ready for the next one of their kind. */
  private readonly spare = new Map<string, UnitModel[]>();

  constructor(scene: Scene, assets: Assets, rig: CameraRig, land: Land, crowds: Iterable<string>) {
    this.scene = scene;
    this.assets = assets;
    this.rig = rig;
    this.land = land;
    for (const name of crowds) {
      const crowd = new Crowd(assets.model(name));
      this.crowds.set(name, crowd);
      scene.add(crowd.mesh);
    }
  }

  private obtain(def: UnitDef): UnitModel {
    const name = assetOf(def);
    const crowd = this.crowds.get(name);
    if (crowd) return crowd.obtain(lookOf(name));
    const old = this.spare.get(name)?.pop();
    if (old) {
      old.root.visible = true;
      return old;
    }
    const asset = this.assets.model(name);
    const model = asset.clips
      ? new FigureModel(asset, lookOf(name))
      : def.kind === 'structure'
        ? this.build(def)
        : new PropModel(asset, def.kind === 'ward' ? 0.6 : 1.4);
    this.scene.add(model.root);
    return model;
  }

  private build(def: UnitDef): StructureModel {
    const ruin = ruinOf(def);
    return new StructureModel(
      this.assets.model(assetOf(def)),
      ruin ? this.assets.model(ruin) : null,
      def.height,
      def.id.startsWith('daywell') ? 0.5 : 1,
    );
  }

  private giveBack({ def, model }: UnitActor): void {
    if (model instanceof PuppetModel) {
      model.crowd.giveBack(model);
      return;
    }
    model.root.visible = false;
    model.reset();
    const name = assetOf(def);
    const shelf = this.spare.get(name);
    if (shelf) shelf.push(model);
    else this.spare.set(name, [model]);
  }

  update(units: ReadonlyMap<number, UnitView>, dt: number, time: number): void {
    for (const [id, view] of units) {
      const actor = this.actors.get(id);
      if (actor) actor.view = view;
      else this.actors.set(id, this.meet(id, view));
    }
    for (const crowd of this.crowds.values()) crowd.begin();
    for (const [id, actor] of this.actors) {
      actor.seen = units.has(id);
      actor.missing = actor.seen ? 0 : actor.missing + dt;
      this.animate(actor, dt, time);
      const { model, def } = actor;
      if (model instanceof PuppetModel && model.root.visible) model.crowd.add(model);
      if (actor.missing < FORGET || def.kind === 'champion' || def.kind === 'structure') continue;
      this.giveBack(actor);
      this.actors.delete(id);
    }
    for (const crowd of this.crowds.values()) crowd.end();
  }

  private meet(id: number, view: UnitView): UnitActor {
    const def = content.units[view.def];
    return {
      id,
      def,
      model: this.obtain(def),
      view,
      trailingHealth: view.health,
      lastX: view.x,
      lastY: view.y,
      speed: 0,
      backwards: false,
      floor: 0,
      seen: true,
      near: true,
      missing: 0,
      fallen: 0,
      swing: 0,
    };
  }

  private animate(actor: UnitActor, dt: number, time: number): void {
    const { view, model, def } = actor;
    const { root, lights } = model;
    const alive = (view.flags & FLAG.alive) !== 0;
    const structure = def.kind === 'structure';
    actor.fallen = alive ? 0 : actor.fallen + dt;
    const rest = def.radius > 1.8 ? GIANT_REST : REST;
    // Ruins stay, and the team remembers where enemy structures are.
    const present = structure || (actor.seen && actor.fallen < rest);
    // A returning champion appears quickly, everything else fades.
    const wanted = !present ? 0 : view.flags & FLAG.hidden ? STEALTH : 1;
    const change = wanted - lights.fade.value;
    lights.fade.value += Math.max(-dt / 0.3, Math.min(dt / 0.16, change));
    actor.near = this.rig.covers(view.x, view.y, EDGE + def.height * 0.7);
    root.visible = actor.near && lights.fade.value > 0.01;
    const stepX = view.x - actor.lastX;
    const stepY = view.y - actor.lastY;
    const travelled = Math.hypot(stepX, stepY);
    if (travelled > 1e-3) {
      const ahead = (stepX * Math.cos(view.facing) + stepY * Math.sin(view.facing)) / travelled;
      // Somebody who only turns around does not dance.
      actor.backwards = ahead < (actor.backwards ? -0.1 : -0.35);
    }
    actor.lastX = view.x;
    actor.lastY = view.y;
    if (view.health > actor.trailingHealth) actor.trailingHealth = view.health;
    else actor.trailingHealth = ease(actor.trailingHealth, view.health, 5, dt);
    if (!root.visible) return;
    const measured = dt > 0 && travelled < 3 ? travelled / dt : 0;
    actor.speed = ease(actor.speed, Math.min(measured, 14), 25, dt);
    actor.floor = structure ? 0 : this.land.floorAt(view.x, view.y);

    root.position.set(view.x, view.lift + actor.floor, -view.y);
    root.rotation.y = view.facing;
    lights.flash.value = ease(lights.flash.value, 0, 22, dt);
    // A whole tower in full red would drown the scene.
    const marked = this.hovered !== actor.id ? 0 : structure ? 0.3 : 1;
    lights.hover.value = ease(lights.hover.value, marked, 30, dt);
    model.update(view, actor.backwards ? -actor.speed : actor.speed, dt, time);
  }

  get(id: number): UnitActor | undefined {
    return this.actors.get(id);
  }
}
