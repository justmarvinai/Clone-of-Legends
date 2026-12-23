import type { AnimationClip, Bone, KeyframeTrack } from 'three';

/** Frames per second of the baked clips. In between, poses are blended. */
const RATE = 30;
/** Position and rotation of one bone. */
export const BONE_STRIDE = 7;

export interface Clip {
  name: string;
  duration: number;
  loop: boolean;
  /** Second at which the blow or shot happens. 0 when there is none. */
  hit: number;
  /** Ground covered by one round of a walking clip. */
  stride: number;
  frames: number;
  /** `frames` poses one after the other. */
  data: Float32Array;
}

export interface ClipSet {
  bones: readonly string[];
  clips: ReadonlyMap<string, Clip>;
}

/** Turns keyframes into evenly spaced poses, which makes reading and blending them trivial. */
export function bakeClips(bones: readonly Bone[], animations: readonly AnimationClip[]): ClipSet {
  const names = bones.map(({ name }) => name);
  const rest = new Float32Array(bones.length * BONE_STRIDE);
  bones.forEach(({ position, quaternion }, i) => {
    position.toArray(rest, i * BONE_STRIDE);
    quaternion.toArray(rest, i * BONE_STRIDE + 3);
  });
  const clips = new Map<string, Clip>();
  for (const animation of animations) {
    const frames = Math.max(2, Math.round(animation.duration * RATE) + 1);
    const data = new Float32Array(frames * rest.length);
    for (let frame = 0; frame < frames; frame++) data.set(rest, frame * rest.length);
    for (const track of animation.tracks) fill(track, names, animation.duration, frames, data, rest.length);
    const { loop = false, hit = 0, stride = 0 } = animation.userData as Partial<Clip>;
    const { name, duration } = animation;
    clips.set(name, { name, duration, loop, hit, stride, frames, data });
  }
  return { bones: names, clips };
}

function fill(
  track: KeyframeTrack,
  names: readonly string[],
  duration: number,
  frames: number,
  data: Float32Array,
  size: number,
): void {
  const dot = track.name.lastIndexOf('.');
  const bone = names.indexOf(track.name.slice(0, dot));
  const kind = track.name.slice(dot + 1);
  if (bone < 0 || (kind !== 'position' && kind !== 'quaternion')) return;
  const offset = bone * BONE_STRIDE + (kind === 'position' ? 0 : 3);
  // Created by the loader for every track, the types just do not mention it.
  const reader = (
    track as unknown as { createInterpolant(): { evaluate(t: number): ArrayLike<number> } }
  ).createInterpolant();
  for (let frame = 0; frame < frames; frame++) {
    const value = reader.evaluate((frame / (frames - 1)) * duration);
    for (let k = 0; k < track.getValueSize(); k++) data[frame * size + offset + k] = value[k];
  }
}

/** Writes the pose of a clip at a moment into `out`. */
export function samplePose(clip: Clip, time: number, out: Float32Array): void {
  const size = out.length;
  const t = clip.loop ? time - Math.floor(time / clip.duration) * clip.duration : time;
  const at = Math.min(1, Math.max(0, t / clip.duration)) * (clip.frames - 1);
  const frame = Math.min(clip.frames - 2, Math.floor(at));
  const share = at - frame;
  const from = frame * size;
  const to = from + size;
  const { data } = clip;
  for (let i = 0; i < size; i += BONE_STRIDE) mixBone(data, from + i, data, to + i, share, out, i);
}

/** Moves `pose` toward `other`. `mask` scales the weight per bone. */
export function blendPose(
  pose: Float32Array,
  other: Float32Array,
  weight: number,
  mask?: Float32Array,
  masked = 0,
): void {
  for (let i = 0, bone = 0; i < pose.length; i += BONE_STRIDE, bone++) {
    const share = mask ? weight * (1 - mask[bone] * masked) : weight;
    if (share > 0.001) mixBone(pose, i, other, i, share, pose, i);
  }
}

/** Straight blend of position and rotation, along the shorter way around. */
function mixBone(
  a: Float32Array,
  i: number,
  b: Float32Array,
  j: number,
  t: number,
  out: Float32Array,
  o: number,
): void {
  const s = 1 - t;
  out[o] = a[i] * s + b[j] * t;
  out[o + 1] = a[i + 1] * s + b[j + 1] * t;
  out[o + 2] = a[i + 2] * s + b[j + 2] * t;
  const dot = a[i + 3] * b[j + 3] + a[i + 4] * b[j + 4] + a[i + 5] * b[j + 5] + a[i + 6] * b[j + 6];
  const u = dot < 0 ? -t : t;
  const x = a[i + 3] * s + b[j + 3] * u;
  const y = a[i + 4] * s + b[j + 4] * u;
  const z = a[i + 5] * s + b[j + 5] * u;
  const w = a[i + 6] * s + b[j + 6] * u;
  const scale = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  out[o + 3] = x * scale;
  out[o + 4] = y * scale;
  out[o + 5] = z * scale;
  out[o + 6] = w * scale;
}

export function applyPose(pose: Float32Array, bones: readonly Bone[]): void {
  for (let i = 0; i < bones.length; i++) {
    const at = i * BONE_STRIDE;
    bones[i].position.set(pose[at], pose[at + 1], pose[at + 2]);
    bones[i].quaternion.set(pose[at + 3], pose[at + 4], pose[at + 5], pose[at + 6]);
  }
}
