/** Moves `value` toward `goal`, equally fast at every frame rate. */
export function ease(value: number, goal: number, speed: number, dt: number): number {
  return value + (goal - value) * (1 - Math.exp(-speed * dt));
}

/** Damped spring for things that wobble. */
export class Spring {
  value = 0;
  speed = 0;
  private readonly stiffness: number;
  private readonly damping: number;

  constructor(stiffness: number, damping: number) {
    this.stiffness = stiffness;
    this.damping = damping;
  }

  kick(amount: number): void {
    this.speed += amount;
  }

  update(dt: number): number {
    // Two half steps keep it stable at low frame rates.
    for (let i = 0; i < 2; i++) {
      this.speed += (-this.stiffness * this.value - this.damping * this.speed) * (dt / 2);
      this.value += this.speed * (dt / 2);
    }
    return this.value;
  }
}
