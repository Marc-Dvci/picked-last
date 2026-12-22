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
  const { mx, my } = roomFor(box);
  return { x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
}

/** How far from the middle of the view the middle of a box may go. */
function roomFor(box: Size): { mx: number; my: number } {
  return { mx: Math.max(0, HALF_WIDTH * SAFE - box.w / 2), my: Math.max(0, HALF_HEIGHT * SAFE - box.h / 2) };
}

/** A ball in the room: part of a hand, the ball itself, a ghost, a point of the path. */
export interface Blob {
  at: V3;
  r: number;
}

/** The same ball as it falls in the view. */
export interface Circle {
  x: number;
  y: number;
  r: number;
}

/** The balls that show in the view, as circles. */
export function outlines(head: Head, blobs: Blob[]): Circle[] {
  const out: Circle[] = [];
  for (const b of blobs) {
    const s = seen(head, b.at);
    if (s.depth < 5) continue;
    const r = (100 * b.r) / s.depth;
    if (Math.abs(s.x) - r < HALF_WIDTH && Math.abs(s.y) - r < HALF_HEIGHT) out.push({ x: s.x, y: s.y, r });
  }
  return out;
}

/** How far the circles reach into a box, added up; 0 when it is clear of them all by `margin`. */
export function overlap(x: number, y: number, box: Size, circles: Circle[], margin: number): number {
  let sum = 0;
  for (const c of circles) {
    const dx = Math.max(0, Math.abs(c.x - x) - box.w / 2);
    const dy = Math.max(0, Math.abs(c.y - y) - box.h / 2);
    const into = c.r + margin - Math.sqrt(dx * dx + dy * dy);
    if (into > 0) sum += into;
  }
  return sum;
}

/** From one tried place to the next, view coordinates. */
const TRY = 2;

/**
 * The cheapest place in the view for a box that is clear of the circles by `margin`, and by more where there is room;
 * the least covered place when none is clear.
 */
export function clearPlace(
  box: Size,
  circles: Circle[],
  margin: number,
  cost: (x: number, y: number) => number,
): { x: number; y: number; covered: number; cost: number } {
  const { mx, my } = roomFor(box);
  const nx = Math.max(1, Math.ceil(mx / TRY));
  const ny = Math.max(1, Math.ceil(my / TRY));
  let best = { x: 0, y: 0, covered: Infinity, cost: Infinity };
  for (let i = -nx; i <= nx; i++) {
    for (let j = -ny; j <= ny; j++) {
      const x = (i / nx) * mx;
      const y = (j / ny) * my;
      const own = cost(x, y);
      if (own >= best.cost) continue;
      const covered = overlap(x, y, box, circles, margin);
      const total = own + (covered > 0 ? 1000 + 10 * covered : Math.min(1.5, 0.4 * overlap(x, y, box, circles, 3 * margin)));
      if (total < best.cost) best = { x, y, covered, cost: total };
    }
  }
  return best;
}
