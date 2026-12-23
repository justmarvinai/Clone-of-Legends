import type { Scene } from 'three';
import { content } from '../../../content/index.ts';
import type { UnitDef } from '../../../sim/core/defs.ts';
import { FLAG, type UnitView } from '../../../worker/protocol.ts';
import { JunoModel } from './juno.ts';
import type { UnitModel } from './model.ts';
import { ease } from './parts.ts';
import { strawModels } from './straw.ts';

const factories: Record<string, () => UnitModel> = { juno: () => new JunoModel(), ...strawModels };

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
  presence: number;
}

/** Keeps one figure per visible unit. */
export class UnitActors {
  readonly actors = new Map<number, UnitActor>();
  hovered = 0;
  private readonly scene: Scene;

  constructor(scene: Scene) {
    this.scene = scene;
  }

  update(units: ReadonlyMap<number, UnitView>, dt: number, time: number): void {
    for (const [id, view] of units) {
      let actor = this.actors.get(id);
      if (!actor) {
        const def = content.units[view.def];
        const model = factories[def.look ?? def.id]();
        this.scene.add(model.root);
        actor = {
          id,
          def,
          model,
          view,
          trailingHealth: view.health,
          lastX: view.x,
          lastY: view.y,
          speed: 0,
          presence: 1,
        };
        this.actors.set(id, actor);
      }
      actor.view = view;
      this.animate(actor, dt, time);
    }
    for (const [id, actor] of this.actors) actor.model.root.visible = units.has(id) && actor.presence > 0.02;
  }

  private animate(actor: UnitActor, dt: number, time: number): void {
    const { view, model } = actor;
    const alive = (view.flags & FLAG.alive) !== 0;
    const travelled = Math.hypot(view.x - actor.lastX, view.y - actor.lastY);
    const measured = dt > 0 && travelled < 3 ? travelled / dt : 0;
    actor.speed = ease(actor.speed, Math.min(measured, 14), 25, dt);
    actor.lastX = view.x;
    actor.lastY = view.y;
    actor.presence = alive ? ease(actor.presence, 1, 14, dt) : ease(actor.presence, 0, 16, dt);
    if (view.health > actor.trailingHealth) actor.trailingHealth = view.health;
    else actor.trailingHealth = ease(actor.trailingHealth, view.health, 5, dt);

    const { root, material } = model;
    root.position.set(view.x, view.lift, -view.y);
    root.rotation.y = view.facing;
    const { presence } = actor;
    root.scale.set(1 + (1 - presence) * 0.25, Math.max(0.02, presence), 1 + (1 - presence) * 0.25);
    material.flash.value = ease(material.flash.value, 0, 16, dt);
    material.hover.value = ease(material.hover.value, this.hovered === actor.id ? 1 : 0, 30, dt);
    model.update(view, actor.speed, dt, time);
  }

  get(id: number): UnitActor | undefined {
    return this.actors.get(id);
  }
}
