// What the wearer can see: the head pose, and points as they fall inside the view. No Lens API.
// View coordinates are cm at 1 m from the eye: x to the right, y up, whatever the real distance is.

import { DEG, V3, add, cross, dot, scale, sub, v3 } from "../Core/Vec3";

/** Half of the SPECS view, about 32 x 37 degrees, in view coordinates. */
export const HALF_WIDTH = 100 * Math.tan(16 * DEG);
export const HALF_HEIGHT = 100 * Math.tan(18.5 * DEG);
/** Words keep this share of the view, so they never touch its edge. */
const SAFE = 0.93;

export interface Head {
  eye: V3;
  forward: V3;
  right: V3;
  up: V3;
}

export interface Seen {
  x: number;
  y: number;
  /** Cm from the eye, along the direction it faces. Negative is behind. */
  depth: number;
}

export interface Size {
  w: number;
  h: number;
}

/** Yaw turns right and pitch looks up, in degrees; both at 0 look along world -z. */
export function headAt(eye: V3, yaw: number, pitch: number): Head {
  const y = yaw * DEG;
  const p = pitch * DEG;
  const forward = v3(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p));
  const right = v3(Math.cos(y), 0, Math.sin(y));
  return { eye, forward, right, up: cross(right, forward) };
}

export function seen(head: Head, p: V3): Seen {
  const d = sub(p, head.eye);
  const depth = dot(d, head.forward);
  const k = 100 / Math.max(1, Math.abs(depth));
  return { x: dot(d, head.right) * k, y: dot(d, head.up) * k, depth };
}

export function unseen(head: Head, x: number, y: number, depth: number): V3 {
  const across = add(scale(head.right, x / 100), scale(head.up, y / 100));
  return add(head.eye, scale(add(head.forward, across), depth));
}

/** `share` below 1 asks for a margin inside the edge. */
export function inView(head: Head, p: V3, share = 1): boolean {
  const s = seen(head, p);
  return s.depth > 0 && Math.abs(s.x) <= HALF_WIDTH * share && Math.abs(s.y) <= HALF_HEIGHT * share;
}

/** The nearest place where a box of this size is wholly inside the view. */
export function keepInside(x: number, y: number, box: Size): { x: number; y: number } {
  const mx = Math.max(0, HALF_WIDTH * SAFE - box.w / 2);
  const my = Math.max(0, HALF_HEIGHT * SAFE - box.h / 2);
  return { x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
}

/** Where a box goes beside a point, clear of the ball, the hands and the path. Returns the offset from the point. */
export function beside(
  at: { x: number; y: number },
  gap: number,
  box: Size,
  avoid: { x: number; y: number; r: number }[],
  path: { x: number; y: number }[],
): { x: number; y: number } {
  const dx = gap + box.w / 2;
  const dy = gap + box.h / 2;
  const tries: [number, number][] = [[dx, 0], [-dx, 0]];
  for (const k of [1, 1.8, 2.6]) tries.push([dx, dy * k], [-dx, dy * k], [dx, -dy * k], [-dx, -dy * k], [0, dy * k], [0, -dy * k]);
  let best = { x: dx, y: 0 };
  let least = Infinity;
  for (const [ox, oy] of tries) {
    const p = keepInside(at.x + ox, at.y + oy, box);
    /** How far a circle reaches into the box. */
    const into = (c: { x: number; y: number }, r: number): number => {
      const ex = Math.max(0, Math.abs(c.x - p.x) - box.w / 2);
      const ey = Math.max(0, Math.abs(c.y - p.y) - box.h / 2);
      return Math.max(0, r - Math.hypot(ex, ey));
    };
    let cost = 0.2 * Math.hypot(p.x - at.x, p.y - at.y) + 20 * into(at, gap * 0.8);
    for (const a of avoid) cost += 6 * into(a, a.r);
    for (const q of path) if (into(q, 0.8) > 0) cost += 1.5;
    if (cost < least) {
      least = cost;
      best = { x: p.x - at.x, y: p.y - at.y };
    }
  }
  return best;
}
