// The two lines of text: no panel, no box. On the wall before a throw, beside the ball's path after one.
// Sizes are in view coordinates (cm at 1 m) and grow with the distance, so the words look equally large everywhere.

import { V3, add, cross, distance, normalize, scale, sub, v3 } from "../Core/Vec3";
import { hex } from "./Drawn";
import { Once } from "./Once";
import { Head, Size, keepInside, seen, unseen } from "./View";

const TITLE_SIZE = 105;
export const DETAIL_SIZE = 74;
const TITLE_WEIGHT = 600;
/** Heavy enough to read over a picture: a dark edge round the letters cannot show on this display. */
export const DETAIL_WEIGHT = 600;
const LINE_GAP = 0.8;
/** Font size to cm: the height of the letters' square, and from one line to the next. */
const EM = 1 / 43.886;
const LEADING = 1.2;
/** Widest line before it wraps. */
const WRAP = 18.5;
const WRAP_CENTERED = 46;
/** After a throw the words take the first of these widths that finds a clear place. */
export const WRAPS = [27, 17.5, 15.8, 14];

export const toVec = (p: V3): vec3 => new vec3(p.x, p.y, p.z);

/** Turns the +z side of an object towards `dir`. */
export const facing = (dir: V3): quat => quat.lookAt(toVec(normalize(dir)), vec3.up());

/** One piece of text, white and bright, that shows whatever is behind it. Its top left corner is where the object is. */
export function lineOfText(parent: SceneObject, name: string, size: number, weight: number): Text {
  const object = global.scene.createSceneObject(name);
  object.setParent(parent);
  const text = object.createComponent("Component.Text") as Text;
  text.size = size;
  text.weight = weight;
  text.textFill.color = hex("#FBF9F2");
  text.horizontalOverflow = HorizontalOverflow.Wrap;
  text.verticalOverflow = VerticalOverflow.Overflow;
  text.verticalAlignment = VerticalAlignment.Top;
  text.depthTest = true;
  text.setRenderOrder(30);
  return text;
}

interface Span {
  from: number;
  to: number;
}

/** Words set in lines no wider than `width`: how many lines, and the widest of them. */
function broken(words: Span[], width: number): { lines: number; wide: number } {
  let lines = 0;
  let wide = 0;
  let from = 0;
  words.forEach((w, i) => {
    if (i === 0 || w.to - from > width) {
      lines++;
      from = w.from;
    }
    wide = Math.max(wide, w.to - from);
  });
  return { lines, wide };
}

/** The narrowest width that takes no more lines than `width` does. */
function balanced(words: Span[], width: number): number {
  const { lines } = broken(words, width);
  let narrow = 0;
  let fits = width;
  for (let i = 0; i < 12; i++) {
    const w = (narrow + fits) / 2;
    if (broken(words, w).lines > lines) narrow = w;
    else fits = w;
  }
  return Math.max(fits, broken(words, fits).wide);
}

export function fadeText(text: Text, opacity: number): void {
  const c = text.textFill.color;
  if (c.w !== opacity) text.textFill.color = new vec4(c.x, c.y, c.z, opacity);
}

export class Words {
  readonly object: SceneObject;
  readonly title: Text;
  readonly detail: Text;
  /** Measured size of both lines together, view coordinates. */
  readonly size: Size = { w: 0, h: 0 };
  private readonly transform: Transform;
  private centered = false;
  private readonly known = new Map<string, Span[]>();
  private readonly fade = new Once(0.2);

  constructor(parent: SceneObject) {
    this.object = global.scene.createSceneObject("Words");
    this.object.setParent(parent);
    this.transform = this.object.getTransform();
    this.title = lineOfText(this.object, "Title", TITLE_SIZE, TITLE_WEIGHT);
    this.detail = lineOfText(this.object, "Detail", DETAIL_SIZE, DETAIL_WEIGHT);
    this.object.enabled = false;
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
      // A new title fades in; a detail that counts along under the same title does not blink.
      if (!this.object.enabled || this.title.text !== title) this.fadeIn();
      this.object.enabled = true;
      this.centered = centered;
      this.title.text = title;
      this.detail.text = detail;
      for (const t of [this.title, this.detail]) t.horizontalAlignment = centered ? HorizontalAlignment.Center : HorizontalAlignment.Left;
      this.wrap(centered ? WRAP_CENTERED : WRAP);
    } else this.measure();
    return changed;
  }

  /** Sets the widest line. Text that takes more than one gets lines of about the same length, with no word left over. */
  wrap(width: number): void {
    for (const t of [this.title, this.detail]) {
      const w = balanced(this.words(t), width) + 0.2;
      // Both lines start at the same edge, or share their middle.
      t.layoutRect = this.centered ? Rect.create(-w / 2, w / 2, -20, 0) : Rect.create(0, w, -20, 0);
    }
    this.measure();
  }

  /** The room both lines would take at a width, without laying them out: Lens Studio allows only a few measurements a frame. */
  fit(width: number): Size & { lines: number } {
    const out = { w: 0, h: 0, lines: 0 };
    for (const t of [this.title, this.detail]) {
      if (t.text === "") continue;
      const { lines, wide } = broken(this.words(t), balanced(this.words(t), width));
      out.w = Math.max(out.w, wide);
      out.h += lines * t.size * EM * LEADING + (out.lines > 0 ? LINE_GAP : 0);
      out.lines += lines;
    }
    return out;
  }

  /** Where each word starts and ends when the text stands on one line, cm. Measured once for each text. */
  private words(t: Text): Span[] {
    const key = t.size + " " + t.text;
    let spans = this.known.get(key);
    if (!spans) {
      t.layoutRect = Rect.create(-100, 100, -20, 0);
      // By letter: joined letters such as "ff" have one position between them, always inside a word.
      const at = new Map<number, number>();
      if (t.text !== "") for (const c of t.getCursorPositions()) at.set(c.index, c.position.x);
      spans = [];
      for (const m of t.text.matchAll(/\S+/g)) {
        const start = m.index as number;
        spans.push({ from: at.get(start) as number, to: at.get(start + m[0].length) as number });
      }
      this.known.set(key, spans);
    }
    return spans;
  }

  fadeIn(): void {
    this.fade.start();
  }

  /** Runs the fade. */
  tick(dt: number): void {
    this.fade.run(dt);
    for (const t of [this.title, this.detail]) fadeText(t, this.fade.way);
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

  /** At a point of the room, facing the eye; at the edge of the view when the point is outside it. */
  at(head: Head, point: V3): void {
    const s = seen(head, point);
    const depth = Math.max(45, Math.min(200, s.depth));
    const p = this.inside(head, point);
    const at = unseen(head, p.x, p.y, depth);
    // Turned to the eye, with the line of text level in the view even towards its corners.
    const x = p.x / 100;
    const y = p.y / 100;
    const line = add(add(scale(head.right, 1 + y * y), scale(head.up, -x * y)), scale(head.forward, -x));
    const towards = normalize(sub(head.eye, at));
    this.put(at, quat.lookAt(toVec(towards), toVec(normalize(cross(towards, line)))), distance(at, head.eye) / 100);
  }

  /** Where the middle of the words falls in the view when they are put at a point. */
  inside(head: Head, point: V3): { x: number; y: number } {
    const s = seen(head, point);
    return keepInside(s.x, s.y, this.size);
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
