// The two lines of text: no panel, no box. On the wall before a throw, beside the ball's path after one.
// Sizes are in view coordinates (cm at 1 m) and grow with the distance, so the words look equally large everywhere.

import { V3, add, cross, distance, normalize, scale, sub, v3 } from "../Core/Vec3";
import { hex } from "./Drawn";
import { Head, Size, keepInside, seen, unseen } from "./View";

const TITLE_SIZE = 81;
const DETAIL_SIZE = 51;
const LINE_GAP = 0.9;
/** Widest line before it wraps. */
const WRAP = 18;
const WRAP_CENTERED = 24;

export const toVec = (p: V3): vec3 => new vec3(p.x, p.y, p.z);

/** Turns the +z side of an object towards `dir`. */
export const facing = (dir: V3): quat => quat.lookAt(toVec(normalize(dir)), vec3.up());

export class Words {
  readonly object: SceneObject;
  readonly title: Text;
  readonly detail: Text;
  /** Measured size of both lines together, view coordinates. */
  readonly size: Size = { w: 0, h: 0 };
  private readonly transform: Transform;
  private centered = false;

  constructor(parent: SceneObject) {
    this.object = global.scene.createSceneObject("Words");
    this.object.setParent(parent);
    this.transform = this.object.getTransform();
    this.title = this.line("Title", TITLE_SIZE);
    this.detail = this.line("Detail", DETAIL_SIZE);
    this.object.enabled = false;
  }

  private line(name: string, size: number): Text {
    const object = global.scene.createSceneObject(name);
    object.setParent(this.object);
    const text = object.createComponent("Component.Text") as Text;
    text.size = size;
    text.textFill.color = hex("#FBF9F2");
    text.horizontalOverflow = HorizontalOverflow.Wrap;
    text.verticalOverflow = VerticalOverflow.Overflow;
    text.verticalAlignment = VerticalAlignment.Top;
    text.depthTest = true;
    text.setRenderOrder(30);
    return text;
  }

  hide(): void {
    if (this.object.enabled) this.object.enabled = false;
  }

  /** Returns true when the text changed. */
  say(title: string, detail: string, centered = false): boolean {
    if (title === "" && detail === "") {
      this.hide();
      return false;
    }
    const changed = !this.object.enabled || this.title.text !== title || this.detail.text !== detail || this.centered !== centered;
    if (changed) {
      this.object.enabled = true;
      this.centered = centered;
      this.title.text = title;
      this.detail.text = detail;
      const half = (centered ? WRAP_CENTERED : WRAP) / 2;
      for (const t of [this.title, this.detail]) {
        t.layoutRect = Rect.create(-half, half, -20, 0);
        t.horizontalAlignment = centered ? HorizontalAlignment.Center : HorizontalAlignment.Left;
      }
    }
    this.measure();
    return changed;
  }

  /** Stacks the lines around the middle of the object, from the boxes the text really takes. */
  private measure(): void {
    const a = this.title.getBoundingBox();
    const b = this.detail.text === "" ? null : this.detail.getBoundingBox();
    const left = b ? Math.min(a.left, b.left) : a.left;
    const right = b ? Math.max(a.right, b.right) : a.right;
    const ah = a.top - a.bottom;
    const h = b ? ah + LINE_GAP + (b.top - b.bottom) : ah;
    this.size.w = right - left;
    this.size.h = h;
    const x = -(left + right) / 2;
    this.title.getTransform().setLocalPosition(new vec3(x, h / 2 - a.top, 0));
    if (b) this.detail.getTransform().setLocalPosition(new vec3(x, h / 2 - ah - LINE_GAP - b.top, 0));
  }

  /** On the wall. `gap` is from `at` to the edge of the text, cm; with centred text `at` is its middle. */
  onWall(at: V3, toWall: V3, gap: number, distanceToWall: number): void {
    const k = distanceToWall / 100;
    const right = v3(-toWall.z, 0, toWall.x);
    const shift = this.centered ? 0 : gap + (this.size.w * k) / 2;
    this.put(add(add(at, scale(right, shift)), scale(toWall, -1)), facing(scale(toWall, -1)), k);
  }

  /** Beside a point, facing the eye, wholly inside the view. `offset` comes from `beside`. */
  near(head: Head, point: V3, offset: { x: number; y: number }): void {
    const s = seen(head, point);
    const depth = Math.max(45, Math.min(200, s.depth));
    const p = keepInside(s.x + offset.x, s.y + offset.y, this.size);
    const at = unseen(head, p.x, p.y, depth);
    // Turned to the eye, with the line of text level in the view even towards its corners.
    const x = p.x / 100;
    const y = p.y / 100;
    const line = add(add(scale(head.right, 1 + y * y), scale(head.up, -x * y)), scale(head.forward, -x));
    const towards = normalize(sub(head.eye, at));
    this.put(at, quat.lookAt(toVec(towards), toVec(normalize(cross(towards, line)))), distance(at, head.eye) / 100);
  }

  private put(at: V3, turn: quat, k: number): void {
    this.transform.setWorldPosition(toVec(at));
    this.transform.setWorldRotation(turn);
    this.transform.setWorldScale(new vec3(k, k, k));
  }

  /** The four corners in the world, to check that they are inside the view. */
  corners(): V3[] {
    const m = this.transform.getWorldTransform();
    return [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, y]) => {
      const p = m.multiplyPoint(new vec3((x * this.size.w) / 2, (y * this.size.h) / 2, 0));
      return v3(p.x, p.y, p.z);
    });
  }
}
