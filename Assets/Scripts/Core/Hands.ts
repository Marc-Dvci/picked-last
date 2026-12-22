// Is the ball in the hands? And when it is not, how far off were they, in words a person can use.

import { V3, cross, distance, dot, mid, normalize, sub, v3 } from "./Vec3";

export interface Palms {
  left: V3 | null;
  right: V3 | null;
}

/** Gap allowed between a palm and the ball's surface, cm. Generous: hand tracking is noisy. */
export const PALM_REACH = 8;

export type Hold = "both" | "one" | "none";

export function holding(ball: V3, radius: number, palms: Palms, reach = PALM_REACH): Hold {
  const near = (p: V3 | null): boolean => p !== null && distance(p, ball) <= radius + reach;
  const n = (near(palms.left) ? 1 : 0) + (near(palms.right) ? 1 : 0);
  return n === 2 ? "both" : n === 1 ? "one" : "none";
}

export interface HandGap {
  /** Cm from the middle of the hands to the ball at the closest moment. */
  gap: number;
  /** "low", "high", "left", "right" or "short": where the hands were, seen by the catcher. */
  where: "low" | "high" | "left" | "right" | "short";
}

/** Keeps the closest moment between the ball and the middle of the hands. */
export class ClosestApproach {
  private best: { ball: V3; hands: V3; gap: number } | null = null;

  add(ball: V3, palms: Palms): void {
    const hands = palms.left && palms.right ? mid(palms.left, palms.right) : palms.left || palms.right;
    if (!hands) return;
    const gap = distance(ball, hands);
    if (!this.best || gap < this.best.gap) this.best = { ball, hands, gap };
  }

  /** `forward` is the direction from the catcher to the wall. Null when no hand was ever seen. */
  result(forward: V3): HandGap | null {
    if (!this.best) return null;
    const ahead = normalize(v3(forward.x, 0, forward.z));
    const right = cross(ahead, v3(0, 1, 0));
    const d = sub(this.best.hands, this.best.ball);
    const side = dot(d, right);
    const depth = dot(d, ahead);
    const most = Math.max(Math.abs(d.y), Math.abs(side), Math.abs(depth));
    const where =
      most === Math.abs(d.y) ? (d.y < 0 ? "low" : "high") : most === Math.abs(side) ? (side < 0 ? "left" : "right") : "short";
    return { gap: this.best.gap, where };
  }
}
