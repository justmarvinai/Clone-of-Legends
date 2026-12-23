import { PerspectiveCamera, Vector3 } from 'three';

const FIELD_OF_VIEW = 36;
/** Angle between the view direction and the ground. */
const PITCH = (56 * Math.PI) / 180;
export const ZOOM = { min: 20, max: 36, start: 32 };
const SCROLL_SPEED = 34;
const EDGE_PIXELS = 6;

export interface ScrollInput {
  /** -1, 0 or 1 per axis, from keys. */
  x: number;
  y: number;
  pointerX: number;
  pointerY: number;
  pointerInside: boolean;
}

/** Fixed-angle camera that follows the champion or scrolls freely. */
export class CameraRig {
  readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 4, 140);
  readonly focus = new Vector3();
  locked = true;
  /** Place of a big moment. While it is set, the camera glides there and stays. */
  guide: { x: number; y: number } | null = null;
  distance = ZOOM.start;
  private wantedDistance = ZOOM.start;
  private shakeAmount = 0;
  private shakeTime = 0;
  private readonly bounds: { x: number; y: number };
  private readonly scratch = new Vector3();
  private readonly near = new Vector3();

  constructor(width: number, height: number) {
    this.bounds = { x: width / 2, y: height / 2 };
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  zoom(steps: number): void {
    this.wantedDistance = Math.min(ZOOM.max, Math.max(ZOOM.min, this.wantedDistance + steps * 2));
  }

  drag(dx: number, dy: number, height: number): void {
    const unitsPerPixel = (2 * this.distance * Math.tan((FIELD_OF_VIEW * Math.PI) / 360)) / height;
    this.focus.x -= dx * unitsPerPixel;
    this.focus.z -= (dy * unitsPerPixel) / Math.sin(PITCH);
  }

  centerOn(x: number, y: number): void {
    this.focus.set(x, 0, -y);
  }

  shake(amount: number): void {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
  }

  update(
    dt: number,
    hero: { x: number; y: number } | undefined,
    scroll: ScrollInput,
    w: number,
    h: number,
  ): void {
    if (this.guide) {
      const glide = 1 - Math.exp(-dt * 4);
      this.focus.x += (this.guide.x - this.focus.x) * glide;
      this.focus.z += (-this.guide.y - this.focus.z) * glide;
    } else if (this.locked && hero) {
      // Close to rigid, with just enough softness to hide direction changes.
      const follow = 1 - Math.exp(-dt * 24);
      this.focus.x += (hero.x - this.focus.x) * follow;
      this.focus.z += (-hero.y - this.focus.z) * follow;
    } else {
      let { x, y } = scroll;
      if (scroll.pointerInside) {
        if (scroll.pointerX <= EDGE_PIXELS) x = -1;
        else if (scroll.pointerX >= w - EDGE_PIXELS) x = 1;
        if (scroll.pointerY <= EDGE_PIXELS) y = 1;
        else if (scroll.pointerY >= h - EDGE_PIXELS) y = -1;
      }
      this.focus.x += x * SCROLL_SPEED * dt;
      this.focus.z -= y * SCROLL_SPEED * dt;
    }
    this.focus.x = Math.min(this.bounds.x, Math.max(-this.bounds.x, this.focus.x));
    this.focus.z = Math.min(this.bounds.y, Math.max(-this.bounds.y, this.focus.z));
    this.distance += (this.wantedDistance - this.distance) * (1 - Math.exp(-dt * 14));

    this.shakeTime += dt;
    this.shakeAmount *= Math.exp(-dt * 9);
    const wobble = this.shakeAmount > 0.002 ? this.shakeAmount : 0;
    const sx = Math.sin(this.shakeTime * 71) * wobble;
    const sz = Math.sin(this.shakeTime * 93 + 1) * wobble;
    this.camera.position.set(
      this.focus.x + sx,
      Math.sin(PITCH) * this.distance,
      this.focus.z + Math.cos(PITCH) * this.distance + sz,
    );
    this.camera.lookAt(this.focus.x + sx, 0, this.focus.z + sz);
    this.camera.updateMatrixWorld();
  }

  /** Whether something at this place can be on screen or throw a shadow into it. `margin` in units. */
  covers(x: number, y: number, margin: number): boolean {
    const { focus, distance, camera } = this;
    const dz = -y - focus.z;
    // The picture shows more land in the distance than close by.
    const far = distance * 0.52 + margin;
    const near = distance * 0.34 + margin;
    if (dz < -far || dz > near) return false;
    const half = distance * (0.43 - (dz / distance) * 0.32) * camera.aspect;
    return Math.abs(x - focus.x) < half + margin;
  }

  /** Point where the ray through a pixel meets the plane at `height`, in simulation coordinates. */
  pick(px: number, py: number, w: number, h: number, height: number, out: { x: number; y: number }): void {
    const { camera, scratch, near } = this;
    scratch.set((px / w) * 2 - 1, 1 - (py / h) * 2, 0.5).unproject(camera);
    near.copy(camera.position);
    scratch.sub(near);
    const t = (height - near.y) / Math.min(-1e-4, scratch.y);
    out.x = near.x + scratch.x * t;
    out.y = -(near.z + scratch.z * t);
  }
}
