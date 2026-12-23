import type { Scene } from 'three';
import { content } from '../../../content/index.ts';
import type { UnitDef } from '../../../sim/core/defs.ts';
import { FLAG, type UnitView } from '../../../worker/protocol.ts';
import type { Assets } from '../assets.ts';
import { ease } from '../motion.ts';
import { Crowd, PuppetModel } from './crowd.ts';
import { FigureModel } from './figure.ts';
import { champions, MINION } from './looks.ts';
import type { UnitModel } from './model.ts';
import { PropModel } from './prop.ts';

/** Seconds a fallen figure lies before it dissolves. */
const REST = 1.1;
/** Seconds without news after which a minion is forgotten. */
const FORGET = 4;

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
  /** The team sees this unit right now. */
  seen: boolean;
  missing: number;
  fallen: number;
  /** Seconds the weapon keeps leaving light behind. */
  swing: number;
}

/** Name of the model file of a unit. */
export function assetOf(def: UnitDef): string {
  return (def.look ?? def.id).replace('.', '_');
}

/** Keeps one figure per known unit. */
export class UnitActors {
  readonly actors = new Map<number, UnitActor>();
  hovered = 0;
  private readonly scene: Scene;
  private readonly assets: Assets;
  private readonly crowds = new Map<string, Crowd>();

  constructor(scene: Scene, assets: Assets, crowds: Iterable<string>) {
    this.scene = scene;
    this.assets = assets;
    for (const name of crowds) {
      const crowd = new Crowd(assets.model(name));
      this.crowds.set(name, crowd);
      scene.add(crowd.mesh);
    }
  }

  private createModel(def: UnitDef): UnitModel {
    const name = assetOf(def);
    const crowd = this.crowds.get(name);
    if (crowd) return crowd.obtain(MINION);
    const asset = this.assets.model(name);
    const model = asset.clips
      ? new FigureModel(asset, champions[name])
      : new PropModel(asset, def.kind === 'structure' ? 0 : 1.4);
    this.scene.add(model.root);
    return model;
  }

  update(units: ReadonlyMap<number, UnitView>, dt: number, time: number): void {
    for (const [id, view] of units) {
      let actor = this.actors.get(id);
      if (!actor) {
        const def = content.units[view.def];
        actor = {
          id,
          def,
          model: this.createModel(def),
          view,
          trailingHealth: view.health,
          lastX: view.x,
          lastY: view.y,
          speed: 0,
          seen: true,
          missing: 0,
          fallen: 0,
          swing: 0,
        };
        this.actors.set(id, actor);
      }
      actor.view = view;
    }
    for (const crowd of this.crowds.values()) crowd.begin();
    for (const [id, actor] of this.actors) {
      actor.seen = units.has(id);
      actor.missing = actor.seen ? 0 : actor.missing + dt;
      this.animate(actor, dt, time);
      const { model } = actor;
      if (!(model instanceof PuppetModel)) continue;
      if (model.root.visible) model.crowd.add(model);
      else if (actor.missing > FORGET) {
        model.crowd.giveBack(model);
        this.actors.delete(id);
      }
    }
    for (const crowd of this.crowds.values()) crowd.end();
  }

  private animate(actor: UnitActor, dt: number, time: number): void {
    const { view, model } = actor;
    const { root, lights } = model;
    const alive = (view.flags & FLAG.alive) !== 0;
    actor.fallen = alive ? 0 : actor.fallen + dt;
    const present = actor.seen && actor.fallen < REST;
    // A returning champion appears quickly, everything else fades.
    lights.fade.value = Math.min(1, Math.max(0, lights.fade.value + (present ? dt / 0.16 : -dt / 0.3)));
    root.visible = lights.fade.value > 0.01;
    if (!root.visible) {
      actor.lastX = view.x;
      actor.lastY = view.y;
      return;
    }
    const travelled = Math.hypot(view.x - actor.lastX, view.y - actor.lastY);
    const measured = dt > 0 && travelled < 3 ? travelled / dt : 0;
    actor.speed = ease(actor.speed, Math.min(measured, 14), 25, dt);
    actor.lastX = view.x;
    actor.lastY = view.y;
    if (view.health > actor.trailingHealth) actor.trailingHealth = view.health;
    else actor.trailingHealth = ease(actor.trailingHealth, view.health, 5, dt);

    root.position.set(view.x, view.lift, -view.y);
    root.rotation.y = view.facing;
    lights.flash.value = ease(lights.flash.value, 0, 22, dt);
    // A whole tower in full red would drown the scene.
    const marked = this.hovered !== actor.id ? 0 : actor.def.kind === 'structure' ? 0.3 : 1;
    lights.hover.value = ease(lights.hover.value, marked, 30, dt);
    model.update(view, actor.speed, dt, time);
  }

  get(id: number): UnitActor | undefined {
    return this.actors.get(id);
  }
}
