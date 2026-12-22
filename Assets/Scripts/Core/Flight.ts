// One throw: hand to the spot on the wall, then back to a point in front of the chest.
// Each leg is a real ballistic arc. `pace` slows the whole flight down, which is the same as
// throwing in weaker gravity: 0.5 takes twice as long along exactly the same path.

import { V3, add, distance, scale, sub, v3 } from "./Vec3";

export const GRAVITY = v3(0, -981, 0);

export interface Leg {
  from: V3;
  velocity: V3;
  /** Seconds at full pace. */
  duration: number;
}

export interface Flight {
  out: Leg;
  back: Leg;
  /** 0 to 1. */
  pace: number;
}

export interface BallState {
  leg: "out" | "back" | "past";
  position: V3;
  /** Seconds of real time left before the ball reaches the catch point; negative once it is past. */
  untilCatch: number;
}

/** The arc that leaves `from` and is at `to` after `duration` seconds. */
export function arc(from: V3, to: V3, duration: number): Leg {
  const drop = scale(GRAVITY, 0.5 * duration * duration);
  return { from, velocity: scale(sub(sub(to, from), drop), 1 / duration), duration };
}

export function legPosition(leg: Leg, t: number): V3 {
  return add(add(leg.from, scale(leg.velocity, t)), scale(GRAVITY, 0.5 * t * t));
}

/** Out at about 4.5 m/s; back in a loop that peaks above the spot, so there is time to follow it. */
export function planFlight(hand: V3, spot: V3, catchPoint: V3, pace: number): Flight {
  if (!(pace > 0 && pace <= 1)) throw new Error("pace must be above 0 and at most 1");
  const outTime = Math.max(0.3, distance(hand, spot) / 450);
  const backTime = Math.max(0.55, distance(spot, catchPoint) / 270);
  return { out: arc(hand, spot, outTime), back: arc(spot, catchPoint, backTime), pace };
}

/** Real seconds from release to the wall. */
export const wallTime = (f: Flight): number => f.out.duration / f.pace;

/** Real seconds from release to the catch point. */
export const catchTime = (f: Flight): number => (f.out.duration + f.back.duration) / f.pace;

/** Where the ball is `t` real seconds after release. Past the catch point it keeps falling. */
export function ballAt(f: Flight, t: number): BallState {
  const own = Math.max(0, t) * f.pace;
  const untilCatch = catchTime(f) - t;
  if (own < f.out.duration) return { leg: "out", position: legPosition(f.out, own), untilCatch };
  const back = own - f.out.duration;
  return {
    leg: back <= f.back.duration ? "back" : "past",
    position: legPosition(f.back, back),
    untilCatch,
  };
}
