import {
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  LatheGeometry,
  Object3D as Node,
  type Object3D,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { ACTION, FLAG, type UnitView } from '../../../worker/protocol.ts';
import type { UnitModel } from './model.ts';
import { ease, joint, paint, Spring, solid, stretch, unitMaterial } from './parts.ts';

const HABIT = 0x2c3350;
const HABIT_LIGHT = 0x4a5580;
const LINEN = 0xf0e4c8;
const CORAL = 0xd2553d;
const BRASS = 0xd9a441;
const WOOD = 0x7a4526;
const STEEL = 0x565b68;
const SKIN = 0xc98a66;

/** Rifle poses relative to the torso: grip position and pitch. */
const READY = { x: 0.34, y: 0.5, z: 0.1, yaw: 0.5, pitch: -0.32 };
const AIM = { x: 0.5, y: 0.82, z: 0.2, yaw: 0, pitch: 0 };

/** Greybox Juno: every part is a simple shape, the motion is what M1 is about. Faces +X. */
export class JunoModel implements UnitModel {
  readonly root = new Node();
  readonly material = unitMaterial();
  private readonly body: Object3D;
  private readonly torso: Object3D;
  private readonly head: Object3D;
  private readonly veil: Object3D;
  private readonly rifle: Object3D;
  private readonly skirt: Object3D;
  private readonly boots: Object3D[] = [];
  private readonly arms: Object3D[] = [];
  private readonly tip: Object3D;
  private readonly gripBack = new Vector3();
  private readonly gripFront = new Vector3();
  private readonly shoulders = [new Vector3(0.02, 0.86, 0.36), new Vector3(0.02, 0.86, -0.36)];
  private stride = 0;
  private aim = 0;
  private aimHold = 0;
  private run = 0;
  private readonly kick = new Spring(260, 24);
  private readonly sway = new Spring(120, 13);
  private readonly flinch = new Spring(300, 26);

  constructor() {
    const { material } = this;
    this.body = joint(this.root, 0, 0, 0);

    for (const side of [1, -1]) {
      const boot = joint(this.body, 0, 0.3, side * 0.2);
      boot.add(
        solid(
          [
            paint(new CapsuleGeometry(0.12, 0.3, 3, 8).translate(0, -0.05, 0), 0x3a2a22, 0x553c2e),
            paint(new BoxGeometry(0.38, 0.16, 0.2).translate(0.09, -0.22, 0), 0x2e211b, 0x4a3327),
          ],
          material,
        ),
      );
      this.boots.push(boot);
    }

    this.skirt = joint(this.body, 0, 1.12, 0);
    const profile = [
      [0.62, -0.94],
      [0.6, -0.8],
      [0.48, -0.42],
      [0.33, -0.05],
      [0.27, 0.12],
    ].map(([x, y]) => new Vector2(x, y));
    this.skirt.add(
      solid(
        [
          paint(new LatheGeometry(profile, 14), HABIT, HABIT_LIGHT),
          paint(new TorusGeometry(0.61, 0.045, 5, 18).rotateX(Math.PI / 2).translate(0, -0.9, 0), CORAL),
          paint(new TorusGeometry(0.3, 0.065, 6, 16).rotateX(Math.PI / 2).translate(0, 0.02, 0), BRASS),
        ],
        material,
      ),
    );

    this.torso = joint(this.body, 0, 1.12, 0);
    this.torso.add(
      solid(
        [
          paint(new CapsuleGeometry(0.27, 0.46, 4, 12).translate(0, 0.45, 0), HABIT, HABIT_LIGHT),
          paint(new ConeGeometry(0.52, 0.42, 14, 1, true).translate(0, 0.82, 0), 0xcdbb96, LINEN),
          paint(new BoxGeometry(0.1, 0.62, 0.14).rotateZ(0.05).translate(0.29, 0.4, 0), CORAL, 0xe77b5c),
        ],
        material,
      ),
    );

    this.head = joint(this.torso, 0.02, 1.2, 0);
    this.head.add(
      solid(
        [
          paint(new SphereGeometry(0.23, 14, 12).translate(0.03, 0, 0), 0xa96c4d, SKIN),
          paint(
            new SphereGeometry(0.27, 14, 12, 0, Math.PI * 2, 0, 1.75).rotateZ(0.42).translate(-0.02, 0.03, 0),
            0xd8c9a6,
            LINEN,
          ),
        ],
        material,
      ),
    );
    // The halo is a priming disc. It leans back so that the game camera sees its face: her signature shape.
    const halo = joint(this.head, -0.3, 0.2, 0);
    halo.rotation.z = -0.85;
    halo.add(
      solid(
        [
          paint(new TorusGeometry(0.46, 0.055, 6, 28).rotateY(Math.PI / 2), 0xc98a2f, 0xffd77f),
          ...Array.from({ length: 9 }, (_, i) =>
            paint(
              new ConeGeometry(0.06, 0.24, 5).translate(0, 0.6, 0).rotateX(((i - 4) * Math.PI) / 5.4),
              0xe8b552,
              0xffdf94,
            ),
          ),
        ],
        material,
      ),
    );
    this.veil = joint(this.head, -0.12, 0.16, 0);
    this.veil.add(
      solid(
        [paint(new BoxGeometry(0.09, 0.86, 0.5).translate(-0.08, -0.4, 0), HABIT, HABIT_LIGHT)],
        material,
      ),
    );

    this.rifle = joint(this.torso, READY.x, READY.y, READY.z);
    const along = (g: CylinderGeometry, x: number) => g.rotateZ(-Math.PI / 2).translate(x, 0, 0);
    this.rifle.add(
      solid(
        [
          paint(new BoxGeometry(0.72, 0.2, 0.1).rotateZ(0.16).translate(-0.42, -0.08, 0), 0x55301b, WOOD),
          paint(new BoxGeometry(1.25, 0.12, 0.11).translate(0.5, -0.05, 0), 0x5e361f, WOOD),
          paint(along(new CylinderGeometry(0.055, 0.065, 2.1, 8), 0.95), STEEL, 0x8a90a0),
          paint(along(new CylinderGeometry(0.085, 0.085, 0.09, 8), 0.45), BRASS),
          paint(along(new CylinderGeometry(0.085, 0.085, 0.09, 8), 1.1), BRASS),
          // Pierced brass bulb near the muzzle: her censer.
          paint(new SphereGeometry(0.15, 10, 8).scale(1.25, 1, 1).translate(1.78, 0, 0), 0xa8752a, 0xf0c25f),
          paint(along(new CylinderGeometry(0.13, 0.065, 0.2, 10), 2.04), 0xb98534, BRASS),
        ],
        material,
      ),
    );
    this.tip = joint(this.rifle, 2.15, 0, 0);

    for (let i = 0; i < 2; i++) {
      const arm = new Node();
      arm.add(
        solid(
          [
            paint(new CylinderGeometry(0.095, 0.13, 0.8, 8).translate(0, 0.4, 0), HABIT, HABIT_LIGHT),
            paint(new CylinderGeometry(0.11, 0.11, 0.08, 8).translate(0, 0.82, 0), LINEN),
            paint(new CylinderGeometry(0.07, 0.08, 0.16, 8).translate(0, 0.92, 0), SKIN),
          ],
          material,
        ),
      );
      this.torso.add(arm);
      this.arms.push(arm);
    }
  }

  update(view: UnitView, speed: number, dt: number, time: number): void {
    const moving = (view.flags & FLAG.moving) !== 0;
    const aiming = view.action !== ACTION.none;
    const channel = view.action === ACTION.cast && view.castSlot === 3;
    if (aiming) this.aimHold = 0.45;
    else this.aimHold = Math.max(0, this.aimHold - dt * (moving ? 3 : 1));
    this.aim = ease(this.aim, aiming || this.aimHold > 0 ? 1 : 0, aiming ? 34 : 9, dt);
    this.run = ease(this.run, moving ? 1 : 0, 20, dt);
    this.stride += speed * dt * 1.55;

    const kick = this.kick.update(dt);
    const sway = this.sway.update(dt);
    const flinch = this.flinch.update(dt);
    const { run, aim, stride } = this;
    const breath = Math.sin(time * 2.1) * 0.012 * (1 - run);
    const airborne = view.lift > 0.02 ? 1 : 0;

    this.body.position.y = Math.abs(Math.sin(stride)) * 0.11 * run + breath;
    this.body.rotation.z = -0.15 * run + kick * 0.35 + airborne * 0.5 + flinch * 0.5;
    this.body.rotation.x = Math.sin(stride) * 0.05 * run;
    this.torso.rotation.y = Math.sin(stride) * 0.13 * run * (1 - aim * 0.7);
    this.torso.rotation.z = channel ? -0.1 : 0;
    this.torso.position.y = 1.12 - (channel ? 0.22 : 0);
    this.head.rotation.z = -this.body.rotation.z * 0.7 - (channel ? 0.05 : 0);
    this.head.rotation.y = -this.torso.rotation.y;
    this.veil.rotation.z =
      -0.12 - run * 0.55 + Math.sin(stride * 2) * 0.09 * run - airborne * 0.9 + kick * 0.6;
    this.skirt.rotation.z = run * 0.1 + sway * 0.4 - airborne * 0.35;
    this.skirt.rotation.x = Math.sin(stride) * 0.07 * run;
    this.skirt.scale.set(1 + run * 0.12, 1 - (channel ? 0.18 : 0), 1);
    for (let i = 0; i < 2; i++) {
      const swing = Math.sin(stride + i * Math.PI) * run;
      this.boots[i].position.x = swing * 0.36 - airborne * 0.3;
      this.boots[i].position.y = 0.3 + Math.max(0, Math.cos(stride + i * Math.PI)) * 0.2 * run;
      this.boots[i].rotation.z = -swing * 0.5 - airborne * 0.6;
    }

    const { rifle } = this;
    const mix = (ready: number, aimed: number) => ready + (aimed - ready) * aim;
    rifle.position.set(mix(READY.x, AIM.x) - kick * 0.8, mix(READY.y, AIM.y), mix(READY.z, AIM.z));
    rifle.rotation.set(
      0,
      mix(READY.yaw, AIM.yaw) + Math.sin(stride) * 0.06 * run,
      mix(READY.pitch, AIM.pitch) + kick * 0.9,
    );
    // The barrel stays level while the body leans.
    rifle.rotation.z -= this.body.rotation.z * aim;
    this.gripBack.set(-0.12, -0.1, 0.02).applyEuler(rifle.rotation).add(rifle.position);
    this.gripFront.set(0.62, -0.08, -0.02).applyEuler(rifle.rotation).add(rifle.position);
    stretch(this.arms[0], this.shoulders[0], this.gripBack);
    stretch(this.arms[1], this.shoulders[1], this.gripFront);
  }

  muzzle(out: Vector3): Vector3 {
    return this.tip.getWorldPosition(out);
  }

  hit(_dirX: number, _dirY: number, strength: number): void {
    this.flinch.kick(2.2 * strength);
    this.sway.kick(2 * strength);
  }

  fire(strength: number): void {
    this.kick.kick(6.5 * strength);
    this.sway.kick(2.4 * strength);
    this.aimHold = 0.45;
  }
}
