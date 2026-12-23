import { Group, type Vector3 } from 'three';
import { FLAG, type UnitView } from '../../../worker/protocol.ts';
import type { ModelAsset } from '../assets.ts';
import { ease } from '../motion.ts';
import type { UnitModel } from './model.ts';
import { PropModel } from './prop.ts';

/** Seconds from the last blow until only the ruin is left. */
export const COLLAPSE = 1.5;

/**
 * A tower, Beacon or Daywell. A tower sinks into its ruin when it falls. A Beacon stays where it is,
 * goes dark, and lights up again when it returns.
 */
export class StructureModel implements UnitModel {
  readonly root = new Group();
  readonly lights: PropModel['lights'];
  private readonly standing: PropModel;
  private readonly ruin: PropModel | null;
  private readonly height: number;
  /** Strength of its own light. The large well would outshine everything around it. */
  private readonly glow: number;
  /** 0 standing, 1 gone. */
  private fall = 0;
  private power = 1;
  private first = true;

  constructor(asset: ModelAsset, ruin: ModelAsset | null, height: number, glow: number) {
    this.height = height;
    this.glow = glow;
    this.standing = new PropModel(asset, 0);
    this.lights = this.standing.lights;
    this.ruin = ruin ? new PropModel(ruin, 0) : null;
    this.root.add(this.standing.root);
    if (!this.ruin) return;
    this.ruin.root.visible = false;
    this.root.add(this.ruin.root);
  }

  /** From 0 when it starts to fall to 1 when it is down. */
  get collapse(): number {
    return this.fall;
  }

  release(): void {}

  play(): void {}
  gesture(): void {}

  hit(): void {}

  reset(): void {}

  socket(name: string, out: Vector3): Vector3 {
    if (this.ruin && this.fall >= 1) return out.set(0, 1.4, 0).add(this.root.position);
    return this.standing.socket(name, out);
  }

  update(view: UnitView, _speed: number, dt: number, time: number): void {
    const alive = (view.flags & FLAG.alive) !== 0;
    const { standing, ruin, lights } = this;
    // The light grows weaker with every wound.
    const health = view.health / Math.max(1, view.maxHealth);
    const wanted = alive ? this.glow * (0.55 + 0.45 * health) : 0;
    // Whoever joins later sees the ruin and not the fall.
    this.power = this.first ? wanted : ease(this.power, wanted, alive ? 1.6 : 5, dt);
    lights.power.value = this.power;
    if (!ruin) {
      this.first = false;
      return;
    }
    if (alive) this.fall = 0;
    else this.fall = this.first ? 1 : Math.min(1, this.fall + dt / COLLAPSE);
    this.first = false;
    ruin.root.visible = this.fall > 0;
    ruin.lights.power.value = 1;
    standing.root.visible = this.fall < 1;
    if (this.fall <= 0 || this.fall >= 1) {
      standing.root.position.y = 0;
      standing.root.rotation.set(0, 0, 0);
      return;
    }
    // It trembles for a moment, tilts, and goes down faster and faster into its own dust.
    const drop = Math.max(0, (this.fall - 0.16) / 0.84);
    const shake = (1 - drop) * 0.05;
    standing.root.position.set(
      Math.sin(time * 91) * shake,
      -this.height * drop * drop,
      Math.sin(time * 77 + 1) * shake,
    );
    standing.root.rotation.set(drop * 0.16, 0, -drop * 0.24);
  }
}
