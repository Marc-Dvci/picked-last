// A small motion that runs once, fast at first and slowing down at the end. It is given the lesson's time, so it holds
// still when the lesson's clock does.

export class Once {
  private t = 0;
  constructor(readonly seconds: number) {}

  start(): void {
    this.t = 0;
  }

  run(dt: number): void {
    this.t = Math.min(this.seconds, this.t + dt);
  }

  /** Share of its time that has passed, 0 to 1. */
  get part(): number {
    return this.t / this.seconds;
  }

  /** How far it has come, 0 to 1. */
  get way(): number {
    return easeOut(this.part);
  }
}

export const easeOut = (x: number): number => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
