import { Group, Mesh, type Scene } from 'three';
import type { BarrierView, SnapshotBuffer } from '../../game/snapshots.ts';
import type { Assets } from '../assets.ts';
import { ease } from '../motion.ts';
import { type UnitMaterial, unitMaterial } from '../units/material.ts';
import { viewer } from '../viewer.ts';
import { dust } from './bursts.ts';
import type { EffectKit } from './kit.ts';

/** Model and height of every gate. The models are exactly as wide as the gates in the rules. */
const looks: Record<string, { asset: string; height: number }> = {
  'brannoch.gate': { asset: 'gate', height: 2.7 },
  'brannoch.vice': { asset: 'gate_tall', height: 3.8 },
};
export const GATE_ASSETS = Object.values(looks).map(({ asset }) => asset);

interface Gate {
  root: Group;
  material: UnitMaterial;
  height: number;
  /** 0 in the ground, 1 standing. */
  raised: number;
  view: BarrierView;
  seen: boolean;
}

/** Gates that shoot out of the ground, slide and sink again. */
export class Gates {
  private readonly gates = new Map<number, Gate>();
  private readonly spare = new Map<string, Gate[]>();
  private readonly scene: Scene;
  private readonly assets: Assets;

  constructor(scene: Scene, assets: Assets) {
    this.scene = scene;
    this.assets = assets;
    // Two of each kind wait from the start, so that the first cast does not stutter.
    for (const visual of Object.keys(looks)) {
      const gates = [this.create(visual), this.create(visual)];
      this.spare.set(visual, gates);
    }
  }

  private create(visual: string): Gate {
    const { asset, height } = looks[visual];
    const { scene: model, map, normalMap } = this.assets.model(asset);
    const material = unitMaterial({ map, normalMap });
    const copy = model.clone();
    copy.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      node.material = material;
      node.castShadow = node.receiveShadow = true;
    });
    const root = new Group();
    root.add(copy);
    root.position.y = -20;
    this.scene.add(root);
    return { root, material, height, raised: 0, view: null!, seen: true };
  }

  update(state: SnapshotBuffer, kit: EffectKit, dt: number): void {
    for (const gate of this.gates.values()) gate.seen = false;
    for (let i = 0; i < state.barrierCount; i++) {
      const view = state.barriers[i];
      let gate = this.gates.get(view.id);
      if (!gate) {
        if (!looks[view.visual]) continue;
        gate = this.spare.get(view.visual)?.pop() ?? this.create(view.visual);
        gate.raised = 0;
        gate.root.visible = true;
        this.gates.set(view.id, gate);
      }
      gate.view = { ...view };
      gate.seen = true;
    }
    for (const [id, gate] of this.gates) {
      const { view, root } = gate;
      const standing = gate.seen && view.remaining > 0.16;
      gate.raised = standing ? ease(gate.raised, 1, 26, dt) : Math.max(0, gate.raised - dt * 5.5);
      if (!standing && gate.raised === 0) {
        root.visible = false;
        this.gates.delete(id);
        this.spare.get(view.visual)?.push(gate);
        continue;
      }
      const { x, y, dirX, dirY, half } = view;
      root.position.set(x, (gate.raised - 1) * gate.height, -y);
      root.rotation.y = Math.atan2(dirY, dirX);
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
}
