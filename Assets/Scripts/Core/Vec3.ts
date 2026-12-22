// Plain vectors in centimetres, y up. No Lens Studio API, so the same files run in the Lens and in Node.

export interface V3 {
  x: number;
  y: number;
  z: number;
}

export const DEG = Math.PI / 180;

export const v3 = (x: number, y: number, z: number): V3 => ({ x, y, z });
export const add = (a: V3, b: V3): V3 => v3(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a: V3, b: V3): V3 => v3(a.x - b.x, a.y - b.y, a.z - b.z);
export const scale = (a: V3, k: number): V3 => v3(a.x * k, a.y * k, a.z * k);
export const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const length = (a: V3): number => Math.sqrt(dot(a, a));
export const distance = (a: V3, b: V3): number => length(sub(a, b));
export const mid = (a: V3, b: V3): V3 => scale(add(a, b), 0.5);

export function cross(a: V3, b: V3): V3 {
  return v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
}

export function normalize(a: V3): V3 {
  const n = length(a);
  return n < 1e-9 ? v3(0, 0, 0) : scale(a, 1 / n);
}

/** Angle between two directions, in degrees. */
export function angleDeg(a: V3, b: V3): number {
  const c = dot(normalize(a), normalize(b));
  return Math.acos(Math.max(-1, Math.min(1, c))) / DEG;
}
