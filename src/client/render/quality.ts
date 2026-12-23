export type QualityLevel = 'low' | 'medium' | 'high';

export interface Quality {
  /** Upper limit for the pixel ratio of the canvas. */
  pixelRatio: number;
  /** Samples per pixel at the edges of shapes. 0 smooths the finished picture instead. */
  samples: number;
  shadowSize: number;
  bloom: boolean;
  /** Share of the plants that grow. */
  plants: number;
}

export const QUALITY: Record<QualityLevel, Quality> = {
  low: { pixelRatio: 1, samples: 0, shadowSize: 1024, bloom: false, plants: 0.3 },
  medium: { pixelRatio: 1.25, samples: 2, shadowSize: 2048, bloom: true, plants: 0.65 },
  high: { pixelRatio: 1.5, samples: 4, shadowSize: 3072, bloom: true, plants: 1 },
};

const STEPS = [1, 0.9, 0.8, 0.7, 0.6] as const;
/** Milliseconds of graphics work per frame. Between the limits nothing changes. */
const TOO_SLOW = 13.5;
const PLENTY = 8.5;

/** Lowers the resolution of the 3D picture when the graphics card falls behind, and raises it again later. */
export class ResolutionGovernor {
  enabled = true;
  private step = 0;
  private average = 0;
  private settle = 0;
  /** Without a graphics timer a raise is a guess, so failed guesses make the next one rarer. */
  private patience = 8;
  private sinceRaise = Infinity;

  get scale(): number {
    return this.enabled ? STEPS[this.step] : 1;
  }

  /** `gpu` is the measured time, or null when the browser does not tell. Returns true when the scale changed. */
  update(interval: number, work: number, gpu: number | null, dt: number): boolean {
    if (!this.enabled || interval > 250) return false;
    // Without a timer: a frame that comes late although the processor was done early waited for the graphics card.
    const cost = gpu ?? (interval > 19.5 && work < interval * 0.6 ? interval : 11);
    this.average += (cost - this.average) * 0.06;
    this.settle += dt;
    this.sinceRaise += dt;
    if (this.settle < 1.2) return false;
    if (this.average > TOO_SLOW && this.step < STEPS.length - 1) {
      if (this.sinceRaise < 4) this.patience = Math.min(120, this.patience * 2.5);
      return this.change(1);
    }
    const relaxed = gpu === null ? this.average < 12 : this.average < PLENTY;
    if (relaxed && this.step > 0 && this.settle > this.patience) {
      this.sinceRaise = 0;
      return this.change(-1);
    }
    return false;
  }

  private change(by: number): boolean {
    this.step += by;
    this.settle = 0;
    this.average = 11;
    return true;
  }

  reset(): void {
    this.step = 0;
    this.settle = 0;
    this.average = 11;
    this.patience = 8;
    this.sinceRaise = Infinity;
  }
}
