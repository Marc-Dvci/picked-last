// The ball at one moment of its flight, as in a strobe photograph: its outline at true size, always facing the eye.
// Watched: a chalk line and a faint red fill. Not watched: an empty, dashed orange outline.

import { V3, distance, sub } from "../Core/Vec3";
import { Drawn } from "./Drawn";
import { clock, dashedRing, ring } from "./Shapes";
import { facing, toVec } from "./Words";

/** Width of the outline, as a share of the ball's radius. */
const BAND = 0.07;
const FILL = 0.16;
/** Closer to the eye than this a ghost is fainter, so that it never stands in the way. Cm. */
export const NEAR = 80;
const FAINT = 0.4;
/** Cm over which it gets there. */
const FADE = 10;

export interface GhostColors {
  chalk: vec4;
  red: vec4;
  orange: vec4;
}

export class Ghost {
  watched = true;
  radius = 0;
  at: V3 = { x: 0, y: 0, z: 0 };
  private readonly outline: Drawn;
  private readonly fill: Drawn;
  private readonly dashed: Drawn;

  constructor(parent: SceneObject, name: string, flat: Material, colors: GhostColors, order: number) {
    this.fill = new Drawn(parent, name + " Fill", flat, colors.red, order, clock(1, 48)).adding();
    this.outline = new Drawn(parent, name + " Watched", flat, colors.chalk, order, ring(1 - BAND, 1));
    this.dashed = new Drawn(parent, name + " Not Watched", flat, colors.orange, order, dashedRing(1 - BAND, 1, 12));
  }

  get visible(): boolean {
    return this.outline.visible || this.dashed.visible;
  }

  /** Of the outline. */
  get opacity(): number {
    return (this.watched ? this.outline : this.dashed).opacity;
  }

  /** As it is drawn. */
  get transform(): Transform {
    return (this.watched ? this.outline : this.dashed).transform;
  }

  hide(): void {
    for (const d of [this.fill, this.outline, this.dashed]) d.visible = false;
  }

  show(at: V3, radius: number, watched: boolean): void {
    this.at = at;
    this.radius = radius;
    this.watched = watched;
    this.fill.visible = this.outline.visible = watched;
    this.dashed.visible = !watched;
  }

  face(eye: V3): void {
    const far = Math.max(0, Math.min(1, (distance(eye, this.at) - NEAR) / FADE));
    const strength = FAINT + (1 - FAINT) * far;
    this.outline.opacity = this.dashed.opacity = strength;
    this.fill.opacity = FILL * strength;
    for (const d of this.watched ? [this.fill, this.outline] : [this.dashed]) {
      d.transform.setWorldPosition(toVec(this.at));
      d.transform.setWorldRotation(facing(sub(eye, this.at)));
      d.transform.setWorldScale(vec3.one().uniformScale(this.radius));
    }
  }
}
