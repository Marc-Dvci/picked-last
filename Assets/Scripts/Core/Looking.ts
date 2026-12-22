// Where the head points, compared with the spot and with the ball.
// SPECS gives Lenses the head pose and no eye position, so every limit here is a generous angle around the head's
// forward direction: the display is about 32 x 37 degrees, and 13 degrees keeps the ball well inside it.

import { V3, angleDeg, sub } from "./Vec3";

export const SPOT_LIMIT_DEG = 7;
export const BALL_LIMIT_DEG = 13;
/** A shorter glance off the ball, s, is noise and does not count. */
export const AWAY_SECONDS = 0.08;

export function offTargetDeg(eye: V3, forward: V3, target: V3): number {
  return angleDeg(forward, sub(target, eye));
}

/** Fills while the head rests on the spot ("count to two") and drains three times faster when it leaves. */
export class SpotHold {
  private held = 0;
  constructor(readonly seconds: number) {}

  update(dt: number, onSpot: boolean): number {
    this.held = onSpot ? Math.min(this.seconds, this.held + dt) : Math.max(0, this.held - 3 * dt);
    return this.fill;
  }

  reset(): void {
    this.held = 0;
  }

  get fill(): number {
    return this.seconds <= 0 ? 1 : this.held / this.seconds;
  }

  get full(): boolean {
    return this.fill >= 1;
  }
}

export interface LookSample {
  position: V3;
  /** Real seconds before the ball reached the catch point. */
  untilCatch: number;
  dt: number;
  onBall: boolean;
}

/** The returning ball, frame by frame, with whether the head was on it. */
export class FollowTrace {
  readonly samples: LookSample[] = [];

  add(sample: LookSample): void {
    this.samples.push(sample);
  }

  /** Share of the return flight with the head on the ball, 0 to 1. */
  get followed(): number {
    let on = 0;
    let all = 0;
    for (const s of this.samples) {
      all += s.dt;
      if (s.onBall) on += s.dt;
    }
    return all === 0 ? 0 : on / all;
  }

  /** Where the head left the ball for good or for at least `minSeconds`; null when it never did. */
  lookedAway(minSeconds = AWAY_SECONDS): LookSample | null {
    let start: LookSample | null = null;
    let run = 0;
    for (const s of this.samples) {
      if (s.onBall) {
        start = null;
        run = 0;
        continue;
      }
      if (!start) start = s;
      run += s.dt;
      if (run >= minSeconds) return start;
    }
    return null;
  }

  /** The path cut into stretches that were watched and stretches that were not, sharing their end points. */
  stretches(): { onBall: boolean; points: V3[] }[] {
    const out: { onBall: boolean; points: V3[] }[] = [];
    const watched = this.watched();
    this.samples.forEach((s, i) => {
      const last = out[out.length - 1];
      if (last && last.onBall === watched[i]) last.points.push(s.position);
      else {
        const points = last ? [last.points[last.points.length - 1], s.position] : [s.position];
        out.push({ onBall: watched[i], points });
      }
    });
    return out;
  }

  /** For each sample, whether it counts as watched: a glance away shorter than AWAY_SECONDS does. */
  private watched(): boolean[] {
    const out = this.samples.map((s) => s.onBall);
    for (let i = 0; i < out.length; i++) {
      if (out[i]) continue;
      let end = i;
      let seconds = 0;
      while (end < out.length && !out[end]) seconds += this.samples[end++].dt;
      if (seconds < AWAY_SECONDS) out.fill(true, i, end);
      i = end;
    }
    return out;
  }
}
