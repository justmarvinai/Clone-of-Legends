import { Group, Mesh, type Scene } from 'three';
import type { BarrierView, SnapshotBuffer } from '../../game/snapshots.ts';
import type { Assets } from '../assets.ts';
import { ease } from '../motion.ts';
import { castShadow } from '../shadows.ts';
import { type UnitMaterial, unitMaterial } from '../units/material.ts';
import { viewer } from '../viewer.ts';
import { dust } from './bursts.ts';
import type { EffectKit } from './kit.ts';

/** How something that stands on the field for a while appears. */
interface StandLook {
  asset: string;
  height: number;
  /** `ground` shoots out of the earth, `open` unfolds like an umbrella. */
  rise: 'ground' | 'open';
  /** What is wide and hangs over people turns thin once it is open, so that nobody is hidden under it. */
  thin?: number;
}

/** Walls. The models are exactly as wide as the walls in the rules. */
const walls: Record<string, StandLook> = {
  'brannoch.gate': { asset: 'gate', height: 2.7, rise: 'ground' },
  'brannoch.vice': { asset: 'gate_tall', height: 3.8, rise: 'ground' },
  'okko.bulkhead': { asset: 'bulkhead', height: 2.6, rise: 'ground' },
  'item.screen': { asset: 'screen', height: 2.6, rise: 'open' },
};
/** Things in the middle of an area. */
const props: Record<string, StandLook> = {
  'item.umbrella': { asset: 'umbrella', height: 4, rise: 'open', thin: 0.34 },
  'item.kettle': { asset: 'kettle', height: 1.4, rise: 'open' },
  'talisman.waygate': { asset: 'door', height: 3.4, rise: 'ground' },
};
const looks = { ...walls, ...props };
export const STAND_ASSETS = Object.entries(looks).map(([visual, { asset }]) => ({ visual, asset }));

/** Direction that looks into the camera. */
const FRONT = -Math.PI / 2;

interface Stand {
  root: Group;
  material: UnitMaterial;
  look: StandLook;
  visual: string;
  /** 0 not there, 1 standing. */
  raised: number;
  /** Seconds since it came. */
  age: number;
  seen: boolean;
  standing: boolean;
  x: number;
  y: number;
  facing: number;
}

/** Gates, screens, umbrellas, doors: models that come and go with walls and areas. */
export class Stands {
  private readonly stands = new Map<number, Stand>();
  private readonly spare = new Map<string, Stand[]>();
  private readonly scene: Scene;
  private readonly assets: Assets;

  constructor(scene: Scene, assets: Assets) {
    this.scene = scene;
    this.assets = assets;
    // Some of each kind wait from the start, so that the first cast does not stutter.
    for (const [visual, { asset }] of Object.entries(looks)) {
      if (!assets.has(asset)) continue;
      const first = this.create(visual);
      this.spare.set(visual, visual.startsWith('item') ? [first] : [first, this.create(visual)]);
    }
  }

  private create(visual: string): Stand {
    const look = looks[visual];
    const { scene: model, map, normalMap } = this.assets.model(look.asset);
    const material = unitMaterial({ map, normalMap });
    const copy = model.clone();
    copy.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      node.material = material;
      castShadow(node);
    });
    const root = new Group();
    root.add(copy);
    root.position.y = -20;
    this.scene.add(root);
    return {
      root,
      material,
      look,
      visual,
      raised: 0,
      age: 0,
      seen: true,
      standing: true,
      x: 0,
      y: 0,
      facing: 0,
    };
  }

  private place(id: number, visual: string, x: number, y: number, facing: number, remaining: number): void {
    let stand = this.stands.get(id);
    if (!stand) {
      stand = this.spare.get(visual)?.pop() ?? this.create(visual);
      stand.raised = stand.age = 0;
      stand.root.visible = true;
      this.stands.set(id, stand);
    }
    stand.x = x;
    stand.y = y;
    stand.facing = facing;
    stand.seen = true;
    stand.standing = remaining > 0.16;
  }

  update(state: SnapshotBuffer, kit: EffectKit, dt: number): void {
    for (const stand of this.stands.values()) stand.seen = false;
    for (let i = 0; i < state.barrierCount; i++) {
      const view = state.barriers[i];
      if (!walls[view.visual]) continue;
      this.place(view.id, view.visual, view.x, view.y, Math.atan2(view.dirY, view.dirX), view.remaining);
      this.foot(kit, view, dt);
    }
    for (let i = 0; i < state.zoneCount; i++) {
      const { id, visual, x, y, remaining } = state.zones[i];
      if (props[visual]) this.place(id, visual, x, y, FRONT, remaining);
    }
    for (const [id, stand] of this.stands) this.move(id, stand, dt);
  }

  private move(id: number, stand: Stand, dt: number): void {
    const { root, look, x, y, facing } = stand;
    const up = stand.seen && stand.standing;
    stand.raised = up ? ease(stand.raised, 1, 26, dt) : Math.max(0, stand.raised - dt * 5.5);
    const { raised } = stand;
    stand.age += dt;
    const thin = look.thin ?? 1;
    stand.material.fade.value = Math.max(thin, 1 - Math.max(0, stand.age - 0.35) * 2.5);
    stand.material.power.value = look.thin ? 0.55 : 1;
    if (!up && raised === 0) {
      root.visible = false;
      this.stands.delete(id);
      this.spare.get(stand.visual)?.push(stand);
      return;
    }
    root.position.set(x, look.rise === 'ground' ? (raised - 1) * look.height : 0, -y);
    // Something that unfolds is tall at once and wide a little later.
    const wide = look.rise === 'open' ? 0.15 + 0.85 * raised * raised : 1;
    root.scale.set(wide, look.rise === 'open' ? 0.4 + 0.6 * raised : 1, wide);
    root.rotation.y = facing;
  }

  /** Coloured strip under a wall that tells whose it is. */
  private foot(kit: EffectKit, view: BarrierView, dt: number): void {
    const { x, y, dirX, dirY, half } = view;
    const own = view.team === viewer.team;
    kit.decals.box(
      x,
      y,
      dirX,
      dirY,
      0.9,
      half * 2 + 0.3,
      own ? [0.5, 0.85, 1.2, 0.5] : [1.6, 0.35, 0.2, 0.6],
    );
    if (view.visual === 'brannoch.vice' && view.remaining > 1.4 && Math.random() < dt * 60) {
      const at = (Math.random() * 2 - 1) * half;
      dust(kit, x - dirY * at, y + dirX * at, 1, -dirX, -dirY, 0.2);
    }
  }
}
