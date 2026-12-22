// Where to stand, and where the spot goes on the wall.

import type { Place } from "./Lesson";
import { V3, dot, normalize, scale, sub, add, v3 } from "./Vec3";

export const STAND_AT = 200;
export const STAND_SLACK = 35;
export const SPOT_ABOVE_EYE = 10;

/** A wall as World Query reports it: a point on it, and the direction it faces. */
export interface Wall {
  point: V3;
  normal: V3;
}

export interface Standing {
  /** Cm from the eyes to the wall, straight on. */
  distance: number;
  ready: boolean;
  place: Place;
  title: string;
  detail: string;
}

export function standing(eye: V3, wall: Wall): Standing {
  const n = normalize(v3(wall.normal.x, 0, wall.normal.z));
  const facing = dot(sub(eye, wall.point), n) >= 0 ? n : scale(n, -1);
  const distance = dot(sub(eye, wall.point), facing);
  const off = distance - STAND_AT;
  const ready = Math.abs(off) <= STAND_SLACK;
  const foot = sub(eye, scale(facing, distance));
  const step = Math.abs(off / 100).toFixed(1) + " m";
  return {
    distance,
    ready,
    place: { spot: add(foot, v3(0, SPOT_ABOVE_EYE, 0)), toWall: scale(facing, -1) },
    title: ready ? "Good. Pinch to start" : "Stand 2 m from a clear wall",
    detail: ready ? "Five throws first, with no help." : off > 0 ? step + " closer" : step + " back",
  };
}
