// The ball, the flat rings, the clock fill and the path as plain triangle lists. No Lens API.
// Each vertex is a position and a texture coordinate, x y z, u v. u is how bright it is, for the material with a
// brightness texture; the flat colours ignore it.

import { V3, add, cross, distance, dot, normalize, scale, sub, v3 } from "../Core/Vec3";

export interface MeshData {
  vertices: number[];
  indices: number[];
}

const STRIDE = 5;
const TURN = 2 * Math.PI;
export const empty = (): MeshData => ({ vertices: [], indices: [] });
const count = (m: MeshData): number => m.vertices.length / STRIDE;

function put(m: MeshData, p: V3, bright = 1): number {
  m.vertices.push(p.x, p.y, p.z, bright, 0.5);
  return count(m) - 1;
}

/** Where the light on the ball comes from, seen by the wearer: above, a little to the left, and from their side. */
const LIGHT = normalize(v3(-0.45, 0.75, 0.7));
/** Halfway between the light and the eye: the middle of the highlight. */
const GLOSS = normalize(add(LIGHT, v3(0, 0, 1)));

/** How bright the ball is where its surface faces `n`; the eye is on the +z side. */
function shade(n: V3): number {
  const lit = Math.max(0, (dot(n, LIGHT) + 0.45) / 1.45);
  return Math.min(1, 0.46 + 0.44 * Math.pow(lit, 0.8) + 0.12 * Math.pow(Math.max(0, dot(n, GLOSS)), 30));
}

/** Radius 1, shaded for an eye on the +z side. */
export function sphere(around = 48, up = 28): MeshData {
  const m = empty();
  for (let i = 0; i <= up; i++) {
    const a = (i / up) * Math.PI;
    for (let j = 0; j <= around; j++) {
      const b = (j / around) * TURN;
      const n = v3(Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b));
      put(m, n, shade(n));
    }
  }
  const row = around + 1;
  for (let i = 0; i < up; i++) {
    for (let j = 0; j < around; j++) {
      const p = i * row + j;
      if (i > 0) m.indices.push(p, p + row, p + 1);
      if (i < up - 1) m.indices.push(p + 1, p + row, p + row + 1);
    }
  }
  return m;
}

/** The raised lines of a playground ball of radius 1: one round the middle and one across it. */
export function seams(half = 0.02): MeshData {
  const m = empty();
  const lift = 1.012;
  const around = 48;
  for (const upright of [false, true]) {
    const first = count(m);
    for (let j = 0; j <= around; j++) {
      const b = (j / around) * TURN;
      for (const s of [-1, 1]) {
        const flat = v3(Math.sin(b), s * half, Math.cos(b));
        const n = normalize(upright ? v3(flat.y, flat.x, flat.z) : flat);
        put(m, scale(n, lift));
      }
    }
    for (let j = 0; j < around; j++) {
      const p = first + 2 * j;
      if (upright) m.indices.push(p, p + 3, p + 2, p, p + 1, p + 3);
      else m.indices.push(p, p + 2, p + 3, p, p + 3, p + 1);
    }
  }
  return m;
}

/** Flat, in the xy plane, facing +z. */
export function ring(inner: number, outer: number, around = 64): MeshData {
  const m = empty();
  for (let j = 0; j <= around; j++) {
    const b = (j / around) * TURN;
    put(m, v3(Math.cos(b) * inner, Math.sin(b) * inner, 0));
    put(m, v3(Math.cos(b) * outer, Math.sin(b) * outer, 0));
  }
  for (let j = 0; j < around; j++) m.indices.push(2 * j, 2 * j + 1, 2 * j + 3, 2 * j, 2 * j + 3, 2 * j + 2);
  return m;
}

/** The same ring cut into equal dashes, each as long as the gap after it. */
export function dashedRing(inner: number, outer: number, count: number, steps = 5): MeshData {
  const m = empty();
  for (let d = 0; d < count; d++) {
    let last = -1;
    for (let j = 0; j <= steps; j++) {
      const b = ((d + (0.5 * j) / steps) / count) * TURN;
      const p = put(m, v3(Math.cos(b) * inner, Math.sin(b) * inner, 0));
      put(m, v3(Math.cos(b) * outer, Math.sin(b) * outer, 0));
      if (last >= 0) m.indices.push(last, last + 1, p + 1, last, p + 1, p);
      last = p;
    }
  }
  return m;
}

/** A disc of radius 1 filled like a clock: from the top, clockwise for whoever it faces. `fill` is 0 to 1. */
export function clock(fill: number, around = 72): MeshData {
  const m = empty();
  const steps = Math.ceil(Math.min(1, fill) * around);
  if (steps < 1) return m;
  put(m, v3(0, 0, 0));
  for (let j = 0; j <= steps; j++) {
    const b = Math.min(fill, j / around) * TURN;
    put(m, v3(Math.sin(b), Math.cos(b), 0));
    if (j > 0) m.indices.push(0, j + 1, j);
  }
  return m;
}

/** An arrowhead with a notch, pointing along +x, about 2 long. */
export function arrow(): MeshData {
  const m = empty();
  for (const [x, y] of [[1, 0], [-0.8, 0.85], [-0.35, 0], [-0.8, -0.85]]) put(m, v3(x, y, 0));
  m.indices.push(0, 1, 2, 0, 2, 3);
  return m;
}

/** Drops points closer together than `least`, which would fold a tube over itself. Keeps both ends. */
function spaced(path: V3[], least: number): V3[] {
  const out: V3[] = [];
  for (const p of path) if (!out.length || distance(p, out[out.length - 1]) >= least) out.push(p);
  const end = path[path.length - 1];
  if (out.length > 1) out[out.length - 1] = end;
  else if (end && distance(end, path[0]) > 1e-3) out.push(end);
  return out;
}

/** A round line through the points, closed at both ends, so it is as wide from every side. */
export function tube(m: MeshData, path: V3[], radius: number, sides = 8): void {
  const pts = spaced(path, radius / 2);
  if (pts.length < 2) return;
  const last = pts.length - 1;
  const along = pts.map((_, i) => normalize(sub(pts[Math.min(last, i + 1)], pts[Math.max(0, i - 1)])));
  let side = Math.abs(along[0].y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0);
  const first = count(m);
  pts.forEach((at, i) => {
    side = normalize(sub(side, scale(along[i], dot(side, along[i]))));
    const other = cross(along[i], side);
    for (let j = 0; j <= sides; j++) {
      const b = (j / sides) * TURN;
      const n = add(scale(side, Math.cos(b)), scale(other, Math.sin(b)));
      put(m, add(at, scale(n, radius)));
    }
  });
  const row = sides + 1;
  for (let i = 0; i < last; i++) {
    for (let j = 0; j < sides; j++) {
      const p = first + i * row + j;
      m.indices.push(p, p + 1, p + row + 1, p, p + row + 1, p + row);
    }
  }
  for (let j = 1; j < sides - 1; j++) {
    const e = first + last * row;
    m.indices.push(first, first + j + 1, first + j, e, e + j, e + j + 1);
  }
}

/** Cuts a path into dashes and the gaps between them, measured along it. */
export function dashes(path: V3[], dash: number, gap: number): { dashes: V3[][]; gaps: V3[][] } {
  const out = { dashes: [] as V3[][], gaps: [] as V3[][] };
  if (path.length === 0) return out;
  let now = [path[0]];
  let on = true;
  let left = dash;
  for (let i = 1; i < path.length; i++) {
    let from = path[i - 1];
    let rest = distance(from, path[i]);
    while (rest > left) {
      from = add(from, scale(normalize(sub(path[i], from)), left));
      rest -= left;
      now.push(from);
      (on ? out.dashes : out.gaps).push(now);
      now = [from];
      on = !on;
      left = on ? dash : gap;
    }
    left -= rest;
    now.push(path[i]);
  }
  if (now.length > 1) (on ? out.dashes : out.gaps).push(now);
  return out;
}
