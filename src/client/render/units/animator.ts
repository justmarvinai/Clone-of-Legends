import type { Slot } from '../../../sim/core/constants.ts';
import { ABILITY_SLOTS, ACTION, FLAG, type UnitView } from '../../../worker/protocol.ts';
import { ease } from '../motion.ts';
import { BONE_STRIDE, blendPose, type Clip, type ClipSet, samplePose } from './pose.ts';

/** Which clips a figure uses for what. */
export interface FigureLook {
  attacks: readonly string[];
  casts?: Partial<Record<Slot, string>>;
  /**
   * Clips that replace standing and walking while `UnitView.stance` has this number. A clip of the same name with
   * `Run` at its end is used for walking.
   */
  stances?: Readonly<Record<number, string>>;
  /** Stances in which the legs keep walking while the rest shoots. */
  strafes?: readonly number[];
  /** Replaces standing while there is nobody to fight. */
  rest?: string;
  /** Carries a fire that dies with it. It is also out during these stances. */
  flame?: readonly number[];
}

/** Bones that keep walking while the rest of the body attacks. */
const LEGS = /^(leg|shin|foot|skirt|coat)/;
/** Seconds after a fight in which a figure keeps its weapon up. */
const READY_TIME = 3.5;
/** Seconds after which a monster lies down again. */
const CALM_TIME = 2.5;
/** From this height on a figure counts as flying, and then its legs move as if it went this fast. */
const AIR = 0.12;
const AIR_PACE = 2;

interface Layer {
  clip: Clip;
  weight: number;
  time: number;
}

/** An attack or ability on top of standing and walking. */
interface Action {
  clip: Clip;
  time: number;
  weight: number;
  /** Before the blow the simulation leads the clip, afterwards it plays on by itself. */
  released: boolean;
  ending: boolean;
  /** Runs at its own pace and ends with the first step or blow. */
  gesture?: boolean;
}

const scratch = new Float32Array(64 * BONE_STRIDE);

/** Mixes the pose of one figure from its clips. Knows nothing about three.js, so it serves single figures and crowds. */
export class Animator {
  readonly pose: Float32Array;
  private readonly look: FigureLook;
  private readonly clips: ReadonlyMap<string, Clip>;
  private readonly other: Float32Array;
  private readonly legs: Float32Array;
  private readonly layers: Layer[] = [];
  private readonly stanceClips: readonly string[];
  private action: Action | null = null;
  private attackCount = 0;
  private readyLeft = 0;
  private moving = 0;
  private dead = 0;
  /** Seconds without walking or fighting. */
  private calm = CALM_TIME;

  constructor({ bones, clips }: ClipSet, look: FigureLook) {
    this.look = look;
    this.clips = clips;
    this.pose = new Float32Array(bones.length * BONE_STRIDE);
    // Only needed for a moment during a blend, so all figures share it.
    this.other = scratch.subarray(0, this.pose.length);
    this.legs = new Float32Array(bones.map((name) => (LEGS.test(name) ? 1 : 0)));
    this.stanceClips = Object.values(look.stances ?? {});
    this.layer('idle').weight = 1;
  }

  private layer(name: string): Layer {
    let layer = this.layers.find(({ clip }) => clip.name === name);
    if (!layer) {
      const clip = this.clips.get(name) ?? this.clips.get('idle')!;
      layer = { clip, weight: 0, time: 0 };
      this.layers.push(layer);
    }
    return layer;
  }

  private start(name: string | undefined): Action | null {
    const clip = name && !this.stanceClips.includes(name) ? this.clips.get(name) : undefined;
    if (!clip) return null;
    // A new blow takes over from the last one, so quick chains do not dip back to standing.
    const weight = this.action && !this.action.ending ? this.action.weight * 0.6 : 0;
    this.action = { clip, time: 0, weight, released: false, ending: false };
    return this.action;
  }

  private get attackClip(): string {
    const { attacks } = this.look;
    return attacks[this.attackCount % attacks.length];
  }

  /** The wind-up is over, the blow happens now. */
  release(kind: Slot | 'attack'): void {
    const name = kind === 'attack' ? this.attackClip : this.look.casts?.[kind];
    let { action } = this;
    if (!action || action.released || action.clip.name !== name) action = this.start(name);
    if (kind === 'attack') this.attackCount++;
    if (!action) return;
    action.released = true;
    action.time = Math.max(action.time, action.clip.hit);
    this.readyLeft = READY_TIME;
  }

  /** Plays a clip that no wind-up announces. It starts shortly before its blow. */
  play(name: string): void {
    const action = this.start(name);
    if (!action) return;
    action.released = true;
    action.time = action.clip.hit * 0.6;
    this.readyLeft = READY_TIME;
  }

  /** Something without a blow, from its first pose on. */
  gesture(name: string): void {
    const action = this.start(name);
    if (action) action.released = action.gesture = true;
  }

  /** `speed` is negative while somebody walks backwards. */
  update(view: UnitView, speed: number, dt: number, time: number): void {
    const alive = (view.flags & FLAG.alive) !== 0;
    this.followAction(view, dt);
    this.readyLeft -= dt;
    this.dead = alive ? 0 : this.dead + dt;
    if (!alive) this.action = null;
    const walking = Math.abs(speed) > 0.35;
    this.calm = walking || view.target || view.action !== ACTION.none ? 0 : this.calm + dt;
    this.moving = ease(this.moving, walking ? 1 : 0, 16, dt);
    let base = walking ? 'run' : this.readyLeft > 0 && this.clips.has('ready') ? 'ready' : 'idle';
    const stance = this.look.stances?.[view.stance];
    if (!alive) base = 'death';
    else if (view.flags & (FLAG.stunned | FLAG.airborne) && this.clips.has('stun')) base = 'stun';
    else if (stance) base = walking && this.clips.has(`${stance}Run`) ? `${stance}Run` : stance;
    else if (this.calm > CALM_TIME && this.look.rest && this.clips.has(this.look.rest)) base = this.look.rest;
    this.standAndWalk(base, view, speed, dt, time);
    const { action } = this;
    if (!action) return;
    const still = stance && !this.look.strafes?.includes(view.stance);
    samplePose(action.clip, action.time, this.other);
    blendPose(this.pose, this.other, action.weight, this.legs, still ? 0 : this.moving);
  }

  private standAndWalk(base: string, view: UnitView, speed: number, dt: number, time: number): void {
    const wanted = this.layer(base);
    if (base === 'death') wanted.time = this.dead;
    const quick = base === 'stun' || base === 'death' || view.stance ? 22 : 13;
    let sum = 0;
    for (const layer of this.layers) {
      const { clip } = layer;
      layer.weight = ease(layer.weight, layer === wanted ? 1 : 0, quick, dt);
      if (layer !== wanted && layer.weight < 0.002) {
        layer.weight = 0;
        if (!clip.loop) layer.time = 0;
        continue;
      }
      // Steps match the ground, whatever the speed is. In the air one long stride has to do.
      const pace = view.lift > AIR ? AIR_PACE : Math.max(Math.abs(speed), 1.2);
      if (clip.stride > 0) layer.time += Math.sign(speed || 1) * (pace / clip.stride) * clip.duration * dt;
      else if (clip.name !== 'death') layer.time += dt;
      // Standing figures would otherwise breathe in step with each other.
      const at = clip.name === 'idle' ? time + view.id * 0.7 : layer.time;
      sum += layer.weight;
      samplePose(clip, at, sum === layer.weight ? this.pose : this.other);
      if (sum !== layer.weight) blendPose(this.pose, this.other, layer.weight / sum);
    }
  }

  private followAction(view: UnitView, dt: number): void {
    const { look } = this;
    if (view.action !== ACTION.none && view.progress < 0.999) {
      const slot = ABILITY_SLOTS[view.castSlot];
      const name = view.action === ACTION.attack ? this.attackClip : slot && look.casts?.[slot];
      let { action } = this;
      if (!action || action.released || action.ending || action.clip.name !== name) action = this.start(name);
      if (action) {
        action.time = action.clip.hit * view.progress;
        this.readyLeft = READY_TIME;
      }
    } else if (this.action && !this.action.released && view.action === ACTION.none) {
      // Neither winding up nor released: somebody stopped the blow.
      this.action.ending = true;
    }
    const { action } = this;
    if (!action) return;
    if (action.released) {
      // Fast attackers finish the follow-through before the next blow begins.
      const rest = action.clip.duration - action.clip.hit;
      const room = Math.max(0.2, view.attackInterval * 0.72);
      action.time += dt * (action.gesture ? 1 : Math.max(1, rest / room));
      if (action.gesture && this.moving > 0.3) action.ending = true;
      if (action.time > action.clip.duration - 0.16) action.ending = true;
    }
    action.weight = ease(action.weight, action.ending ? 0 : 1, action.ending ? 14 : 26, dt);
    if (action.ending && action.weight < 0.02) this.action = null;
  }
}
