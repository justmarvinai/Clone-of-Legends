import {
  BoxGeometry,
  type BufferGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Object3D as Node,
  type Object3D,
  SphereGeometry,
  TorusGeometry,
  type Vector3,
} from 'three';
import { ACTION, FLAG, type UnitView } from '../../../worker/protocol.ts';
import type { UnitModel } from './model.ts';
import { ease, joint, paint, Spring, solid, unitMaterial } from './parts.ts';

const STRAW = 0xd8b152;
const STRAW_DARK = 0xa67c2e;
const SACK = 0xc9a877;
const SACK_DARK = 0x9c7c50;
const ROPE = 0x7d5a34;
const WOOD = 0x80573a;
const WOOD_DARK = 0x55371f;
const RED = 0xb8402f;
const WHITE = 0xece0c4;

function bundle(radius: number, height: number, y: number): BufferGeometry[] {
  return [
    paint(
      new CylinderGeometry(radius * 0.86, radius, height, 10).translate(0, y + height / 2, 0),
      STRAW_DARK,
      STRAW,
    ),
    paint(
      new ConeGeometry(radius * 1.25, height * 0.35, 10, 1, true).translate(0, y + height * 0.12, 0),
      STRAW_DARK,
      STRAW,
    ),
    paint(
      new TorusGeometry(radius * 0.95, 0.05, 5, 14).rotateX(Math.PI / 2).translate(0, y + height * 0.72, 0),
      ROPE,
    ),
  ];
}

/** Shared behaviour of all straw figures: they lean away from hits and swing back. */
abstract class StrawModel implements UnitModel {
  readonly root: Object3D = new Node();
  readonly material = unitMaterial();
  protected readonly tilt = joint(this.root, 0, 0, 0);
  private readonly wobbleX = new Spring(130, 7);
  private readonly wobbleZ = new Spring(130, 7);
  protected muzzleNode: Object3D = this.tilt;
  protected readonly weight: number = 1;

  update(view: UnitView, speed: number, dt: number, time: number): void {
    this.animate(view, speed, dt, time);
    this.tilt.rotation.x += this.wobbleX.update(dt);
    this.tilt.rotation.z += this.wobbleZ.update(dt);
  }

  /** Sets the base pose, including `tilt.rotation`. The wobble is added on top. */
  protected abstract animate(view: UnitView, speed: number, dt: number, time: number): void;

  muzzle(out: Vector3): Vector3 {
    return this.muzzleNode.getWorldPosition(out);
  }

  hit(dirX: number, dirY: number, strength: number): void {
    // World direction into the figure's own frame.
    const angle = this.root.rotation.y;
    const x = dirX * Math.cos(angle) + dirY * Math.sin(angle);
    const z = dirX * Math.sin(angle) - dirY * Math.cos(angle);
    this.wobbleZ.kick((-x * 4.2 * strength) / this.weight);
    this.wobbleX.kick((z * 4.2 * strength) / this.weight);
  }

  fire(): void {}
}

export class PostModel extends StrawModel {
  constructor() {
    super();
    this.tilt.add(
      solid(
        [
          paint(new CylinderGeometry(0.1, 0.13, 2.1, 7).translate(0, 1.05, 0), WOOD_DARK, WOOD),
          paint(new CylinderGeometry(0.07, 0.07, 1.9, 7).rotateX(Math.PI / 2).translate(0, 1.65, 0), WOOD),
          ...bundle(0.48, 1.15, 0.72),
          paint(new CylinderGeometry(0.4, 0.4, 0.06, 20).rotateZ(Math.PI / 2).translate(0.5, 1.35, 0), WHITE),
          paint(
            new CylinderGeometry(0.28, 0.28, 0.07, 20).rotateZ(Math.PI / 2).translate(0.51, 1.35, 0),
            RED,
          ),
          paint(
            new CylinderGeometry(0.13, 0.13, 0.08, 16).rotateZ(Math.PI / 2).translate(0.52, 1.35, 0),
            WHITE,
          ),
          paint(new SphereGeometry(0.3, 12, 10).scale(1, 1.12, 1).translate(0, 2.25, 0), SACK_DARK, SACK),
        ],
        this.material,
      ),
    );
  }

  protected animate(): void {
    this.tilt.rotation.set(0, 0, 0);
  }
}

export class PipModel extends StrawModel {
  protected override readonly weight = 0.6;
  constructor() {
    super();
    this.tilt.add(
      solid(
        [
          paint(new ConeGeometry(0.42, 0.75, 9).translate(0, 0.38, 0), STRAW_DARK, STRAW),
          paint(new SphereGeometry(0.27, 10, 8).translate(0.03, 0.83, 0), SACK_DARK, SACK),
          paint(new ConeGeometry(0.34, 0.36, 9).translate(0, 1.13, 0), 0x8d3a4a, 0xc4586a),
        ],
        this.material,
      ),
    );
  }

  protected animate(view: UnitView, _speed: number, _dt: number, time: number): void {
    this.tilt.rotation.set(0, 0, Math.sin(time * 2.2 + view.id) * 0.05);
  }
}

export class RunnerModel extends StrawModel {
  private readonly wheel: Object3D;
  constructor() {
    super();
    this.wheel = joint(this.root, 0, 0.45, 0);
    this.wheel.add(
      solid(
        [
          paint(new TorusGeometry(0.4, 0.07, 6, 18), WOOD_DARK, WOOD),
          ...[0, 1, 2].map((i) => paint(new BoxGeometry(0.78, 0.07, 0.06).rotateZ((i * Math.PI) / 3), WOOD)),
        ],
        this.material,
      ),
    );
    this.tilt.position.y = 0.45;
    this.tilt.add(
      solid(
        [
          paint(new CylinderGeometry(0.07, 0.07, 0.8, 7).translate(0, 0.5, 0), WOOD),
          ...bundle(0.4, 0.95, 0.55),
          paint(new CylinderGeometry(0.06, 0.06, 1.5, 7).rotateX(Math.PI / 2).translate(0, 1.25, 0), WOOD),
          paint(new SphereGeometry(0.27, 12, 10).translate(0, 1.75, 0), SACK_DARK, SACK),
          paint(new BoxGeometry(0.7, 0.32, 0.03).translate(-0.42, 1.78, 0), 0x2f7f83, 0x53b0ad),
        ],
        this.material,
      ),
    );
  }

  protected animate(view: UnitView, speed: number, dt: number): void {
    this.wheel.rotation.z -= (speed * dt) / 0.45;
    this.tilt.rotation.set(0, 0, view.flags & FLAG.moving ? -0.16 : 0);
  }
}

export class BruteModel extends StrawModel {
  protected override readonly weight = 2;
  private readonly arms: Object3D[] = [];
  private readonly feet: Object3D[] = [];
  private stride = 0;
  private raise = 0;
  private slam = 0;

  constructor() {
    super();
    for (const side of [1, -1]) {
      const foot = joint(this.root, 0, 0.35, side * 0.42);
      foot.add(solid([paint(new CylinderGeometry(0.24, 0.3, 0.7, 8), WOOD_DARK, WOOD)], this.material));
      this.feet.push(foot);
    }
    this.tilt.position.y = 0.6;
    this.tilt.add(
      solid(
        [
          paint(new BoxGeometry(1.15, 1.35, 1.6, 2, 2, 2).translate(0, 0.75, 0), STRAW_DARK, STRAW),
          paint(new BoxGeometry(1.2, 0.09, 1.66).translate(0, 0.4, 0), ROPE),
          paint(new BoxGeometry(1.2, 0.09, 1.66).translate(0, 1.1, 0), ROPE),
          paint(new CapsuleGeometry(0.36, 0.2, 4, 12).translate(0.3, 1.72, 0), SACK_DARK, SACK),
          paint(new ConeGeometry(0.1, 0.5, 7).rotateZ(-0.5).translate(0.2, 2.2, 0.3), WOOD_DARK, WHITE),
          paint(new ConeGeometry(0.1, 0.5, 7).rotateZ(-0.5).translate(0.2, 2.2, -0.3), WOOD_DARK, WHITE),
        ],
        this.material,
      ),
    );
    for (const side of [1, -1]) {
      const arm = joint(this.tilt, 0.1, 1.25, side * 0.95);
      arm.add(
        solid(
          [
            paint(new CylinderGeometry(0.17, 0.24, 1.3, 8).translate(0, -0.6, 0), WOOD_DARK, WOOD),
            paint(new SphereGeometry(0.34, 10, 8).translate(0, -1.3, 0), STRAW_DARK, STRAW),
          ],
          this.material,
        ),
      );
      this.arms.push(arm);
    }
  }

  protected animate(view: UnitView, speed: number, dt: number): void {
    const winding = view.action === ACTION.attack;
    this.raise = ease(this.raise, winding ? 1 : 0, winding ? 14 : 22, dt);
    this.slam = ease(this.slam, 0, 7, dt);
    this.stride += speed * dt * 1.15;
    const walk = view.flags & FLAG.moving ? 1 : 0;
    const step = Math.sin(this.stride) * walk;
    this.tilt.rotation.set(step * 0.13, 0, -0.08 * walk + this.raise * 0.16 - this.slam * 0.3);
    for (let i = 0; i < 2; i++) {
      const swing = Math.sin(this.stride + i * Math.PI) * walk;
      this.feet[i].position.x = swing * 0.4;
      this.feet[i].position.y = 0.35 + Math.max(0, Math.cos(this.stride + i * Math.PI)) * 0.22 * walk;
      this.arms[i].rotation.z = 0.25 - swing * 0.5 + this.raise * 2.3 + this.slam * 0.6;
    }
  }

  override fire(): void {
    this.slam = 1;
  }
}

export class SentryModel extends StrawModel {
  private readonly lamp: Object3D;
  constructor() {
    super();
    const legs = [0, 1, 2].map((i) =>
      paint(
        new CylinderGeometry(0.06, 0.09, 1.7, 6)
          .rotateZ(0.42)
          .translate(0.36, 0.78, 0)
          .rotateY((i * Math.PI * 2) / 3),
        WOOD_DARK,
        WOOD,
      ),
    );
    this.tilt.add(
      solid(
        [
          ...legs,
          ...bundle(0.34, 0.8, 1.35),
          paint(new BoxGeometry(0.14, 0.14, 1.3).translate(0, 2.0, 0), WOOD),
        ],
        this.material,
      ),
    );
    this.lamp = joint(this.tilt, 0, 2.6, 0);
    this.lamp.add(
      solid(
        [
          paint(new SphereGeometry(0.42, 12, 10), 0x5b4aa8, 0xa998f0),
          paint(new CylinderGeometry(0.3, 0.44, 0.16, 12).translate(0, 0.38, 0), 0x3b3550, 0x5a5478),
          paint(
            new CylinderGeometry(0.14, 0.2, 0.3, 10).rotateZ(-Math.PI / 2).translate(0.5, 0, 0),
            0x3b3550,
            0x6f6892,
          ),
        ],
        this.material,
      ),
    );
    this.muzzleNode = joint(this.lamp, 0.6, 0, 0);
  }

  protected animate(view: UnitView): void {
    this.tilt.rotation.set(0, 0, 0);
    const charge = view.action === ACTION.cast ? view.progress : 0;
    this.lamp.scale.setScalar(1 + charge * 0.28);
  }
}

export const strawModels: Record<string, () => UnitModel> = {
  'straw.post': () => new PostModel(),
  'straw.pip': () => new PipModel(),
  'straw.runner': () => new RunnerModel(),
  'straw.brute': () => new BruteModel(),
  'straw.sentry': () => new SentryModel(),
};
