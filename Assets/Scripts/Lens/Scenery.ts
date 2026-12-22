// Everything the wearer sees except the words and the buttons: a school gym's red ball, yellow court lines, chalk path.

import { ROW_NAMES } from "../Core/Lesson";
import type { FollowTrace } from "../Core/Looking";
import { DEG, V3, add, angleDeg, distance, scale, sub } from "../Core/Vec3";
import { Drawn, hex } from "./Drawn";
import { Ghost } from "./Ghost";
import { Once, easeOut } from "./Once";
import { arrow, clock, dashes, empty, ring, seams, sphere, tube } from "./Shapes";
import { Blob, HALF_HEIGHT, HALF_WIDTH, Head, seen, unseen } from "./View";
import { DETAIL_SIZE, DETAIL_WEIGHT, facing, fadeText, lineOfText, toVec } from "./Words";

/** The display adds light, so green or blue in it would turn the ball pink: it is shaded, highlight included, in red alone. */
const RED = hex("#FF0800");
const SEAM = hex("#8C0000");
const YELLOW = hex("#FFD23F");
const CHALK = hex("#F4F1EA");
const ORANGE = hex("#FF8A1F");
/** Black gives no light, so it cannot be seen on this display, but it hides what is behind it. */
const NOTHING = hex("#000000");
/** Half the width of the line that joins the ghosts, its dashes and the gaps between them, cm. */
const LINE = 0.25;
const DASH = 4;
const DASH_GAP = 3.5;
/** Radius of the solid dot where the wearer looked away, cm. */
const MARK = 1.7;
/** Steps of the strobe, the wall and the hands included. */
const GHOSTS = 9;
/** The results, cm at 2 m: radius of a ball, from one ball to the next, from a row's name to its first ball. */
const RESULT_BALL = 3.9;
const RESULT_STEP = 10.6;
const NAME_GAP = 3.5;
/** The balls of the results come one after the other: seconds from one to the next, and for each to grow. 1.5 s for all ten. */
const NEXT_BALL = 0.14;
const GROW = 0.24;
/** From the top of the first row to the bottom of the second. */
export const RESULTS_HIGH = RESULT_STEP + 2 * RESULT_BALL;
/** How much wider the ring is when the ball leaves the wall, and how much the full spot swells to say "throw now". */
const RING_OPEN = 2;
const PULSE = 0.14;

export class Scenery {
  readonly root: SceneObject;
  readonly ball: Drawn;
  readonly spot: Drawn;
  readonly spotFill: Drawn;
  readonly ring: Drawn;
  readonly watched: Drawn;
  readonly unwatched: Drawn;
  /** The ball at equal steps of time, from the wall to the hands. */
  readonly ghosts: Ghost[] = [];
  /** Everything the path covers, for the words to keep clear of; empty when it is hidden. */
  readonly path: Blob[] = [];
  readonly marker: Drawn;
  readonly arrow: Drawn;
  readonly results: SceneObject;
  /** Two rows of five: before on top, after below. */
  readonly tokens: { caught: Drawn; missed: Drawn }[][] = [];
  private readonly seam: Drawn;
  /** Between the dashes, so that a watched stretch behind them does not show through. */
  private readonly gaps: Drawn;
  /** The names of the two rows. */
  readonly names: Text[] = [];
  private spotSize = 0;
  private fill = -1;
  private ringBand = 0;
  private spin = 0;
  private readonly spotIn = new Once(0.25);
  private readonly pulse = new Once(0.28);
  private readonly ringIn = new Once(0.28);

  constructor(parent: SceneObject, flat: Material, rubber: Material) {
    this.root = parent;
    this.spot = new Drawn(parent, "Spot", flat, YELLOW, 2);
    this.spotFill = new Drawn(parent, "Spot Fill", flat, YELLOW, 1);
    this.spotFill.opacity = 0.8;
    this.ball = new Drawn(parent, "Ball", rubber, RED, 5, sphere());
    this.seam = new Drawn(this.ball.object, "Seam", flat, SEAM, 6, seams());
    this.seam.visible = true;
    this.ring = new Drawn(parent, "Ball Ring", flat, YELLOW, 7);
    this.watched = new Drawn(parent, "Path Watched", flat, CHALK, 8).solid();
    this.gaps = new Drawn(parent, "Path Gaps", flat, NOTHING, 9).solid();
    this.unwatched = new Drawn(parent, "Path Not Watched", flat, ORANGE, 9).solid();
    // Far to near, so that the nearest ghost is drawn last.
    for (let n = 0; n < GHOSTS; n++) this.ghosts.push(new Ghost(parent, "Ghost " + (n + 1), flat, { chalk: CHALK, red: RED, orange: ORANGE }, 10 + n));
    this.marker = new Drawn(parent, "Looked Away Mark", flat, ORANGE, 20, clock(1, 32)).onTop();
    this.arrow = new Drawn(parent, "Edge Arrow", flat, YELLOW, 21, arrow());
    this.results = global.scene.createSceneObject("Results");
    this.results.setParent(parent);
    for (const row of ["Before", "After"]) {
      this.tokens.push([1, 2, 3, 4, 5].map((n) => {
        const caught = new Drawn(this.results, row + " " + n + " Caught", rubber, RED, 5, sphere(28, 16));
        const missed = new Drawn(this.results, row + " " + n + " Missed", flat, RED, 5, ring(0.8, 1));
        return { caught, missed };
      }));
    }
    for (const name of ROW_NAMES) {
      const text = lineOfText(this.results, name, DETAIL_SIZE, DETAIL_WEIGHT);
      text.text = name;
      text.horizontalOverflow = HorizontalOverflow.Overflow;
      text.horizontalAlignment = HorizontalAlignment.Right;
      text.verticalAlignment = VerticalAlignment.Center;
      text.layoutRect = Rect.create(-20, 0, -2, 2);
      text.getTransform().setLocalScale(vec3.one().uniformScale(2));
      this.names.push(text);
    }
    this.results.enabled = false;
  }

  /** Moves the small motions on, in the lesson's time. */
  run(dt: number): void {
    for (const m of [this.spotIn, this.pulse, this.ringIn]) m.run(dt);
  }

  hideAll(): void {
    for (const d of [this.ball, this.spot, this.spotFill, this.ring, this.marker, this.arrow]) d.visible = false;
    this.hidePath();
    this.results.enabled = false;
  }

  showBall(at: V3, radius: number, turn: number, eye: V3): void {
    this.ball.visible = true;
    this.spin += turn;
    this.ball.transform.setWorldPosition(toVec(at));
    this.ball.transform.setWorldScale(vec3.one().uniformScale(radius));
    // The light on it stays put for the eye while the seams roll with the flight. Tilted, so that both of them show.
    this.ball.transform.setWorldRotation(facing(sub(eye, at)));
    this.seam.transform.setLocalRotation(quat.fromEulerAngles(0.5 + this.spin, 0.6, 0.25));
  }

  /** `size` is the spot's width in cm. */
  showSpot(at: V3, toWall: V3, size: number, fill: number): void {
    if (!this.spot.visible) this.spotIn.start();
    if (fill < 1) this.pulse.start();
    const line = Math.max(0.5, size * 0.055);
    if (size !== this.spotSize) {
      this.spotSize = size;
      this.spot.set(ring(size / 2 - line, size / 2));
    }
    const steps = Math.floor(fill * 72) / 72;
    if (steps !== this.fill) {
      this.fill = steps;
      this.spotFill.set(clock(steps));
    }
    const place = toVec(sub(at, toWall));
    for (const d of [this.spot, this.spotFill]) {
      d.visible = true;
      d.transform.setWorldPosition(place);
      d.transform.setWorldRotation(facing(scale(toWall, -1)));
    }
    this.spotFill.visible = steps > 0;
    const k = (0.6 + 0.4 * this.spotIn.way) * (fill < 1 ? 1 : 1 + PULSE * Math.sin(Math.PI * this.pulse.part));
    this.spot.opacity = this.spotIn.way;
    this.spot.transform.setWorldScale(vec3.one().uniformScale(k));
    this.spotFill.transform.setWorldScale(vec3.one().uniformScale(k * (size / 2 - line * 1.8)));
  }

  /** The spot's width as drawn, cm. */
  get spotWidth(): number {
    return this.spotSize;
  }

  /** Closes on the ball as it leaves the wall, to twice its width; at higher levels its line is thinner as well as fainter. */
  showRing(at: V3, eye: V3, radius: number, strength: number): void {
    const band = 0.1 + 0.16 * strength;
    if (band !== this.ringBand) {
      this.ringBand = band;
      this.ring.set(ring(2 - band, 2));
    }
    if (!this.ring.visible) this.ringIn.start();
    this.ring.visible = true;
    this.ring.opacity = strength * this.ringIn.way;
    this.ring.transform.setWorldPosition(toVec(at));
    this.ring.transform.setWorldRotation(facing(sub(eye, at)));
    this.ring.transform.setWorldScale(vec3.one().uniformScale(radius * (RING_OPEN + (1 - RING_OPEN) * this.ringIn.way)));
  }

  /**
   * The way the ball came back, as a strobe photograph: a ghost of the ball at equal steps of time from the wall to the
   * hands, joined by a thin line. `ball` is where it ended, and ghosts that would touch it are left out.
   */
  showPath(trace: FollowTrace, radius: number, ball: V3, eye: V3): void {
    const { samples } = trace;
    const solid = empty();
    const broken = empty();
    const between = empty();
    const watched: boolean[] = [];
    for (const s of trace.stretches()) {
      // Each stretch after the first repeats the end of the one before.
      for (let i = watched.length ? 1 : 0; i < s.points.length; i++) watched.push(s.onBall);
      if (s.onBall) tube(solid, s.points, LINE);
      else {
        const cut = dashes(s.points, DASH, DASH_GAP);
        for (const d of cut.dashes) tube(broken, d, LINE);
        for (const g of cut.gaps) tube(between, g, LINE * 1.3);
      }
    }
    this.watched.set(solid);
    this.unwatched.set(broken);
    this.gaps.set(between);
    this.watched.visible = solid.indices.length > 0;
    this.unwatched.visible = broken.indices.length > 0;
    this.gaps.visible = between.indices.length > 0;

    this.path.length = 0;
    for (const s of samples) {
      const last = this.path[this.path.length - 1];
      if (!last || distance(last.at, s.position) >= 4) this.path.push({ at: s.position, r: LINE });
    }
    const start = samples[0].untilCatch;
    const end = samples[samples.length - 1].untilCatch;
    const size = (p: V3): number => Math.asin(Math.min(1, radius / Math.max(radius, distance(p, eye)))) / DEG;
    let i = 0;
    this.ghosts.forEach((ghost, n) => {
      const t = start + ((end - start) * n) / (GHOSTS - 1);
      while (i < samples.length - 2 && samples[i + 1].untilCatch > t) i++;
      const a = samples[i];
      const b = samples[Math.min(samples.length - 1, i + 1)];
      const k = a === b ? 0 : Math.max(0, Math.min(1, (a.untilCatch - t) / (a.untilCatch - b.untilCatch)));
      const at = add(a.position, scale(sub(b.position, a.position), k));
      const touching = distance(at, ball) < 2 * radius;
      const inFront = angleDeg(sub(at, eye), sub(ball, eye)) < size(at) + size(ball);
      if (touching || inFront) ghost.hide();
      else {
        ghost.show(at, radius, watched[k < 0.5 ? i : Math.min(samples.length - 1, i + 1)]);
        this.path.push({ at, r: radius });
      }
    });
    this.facePath(eye);
  }

  /** Turns the ghosts to the eye, wherever the wearer walks. */
  facePath(eye: V3): void {
    for (const g of this.ghosts) if (g.visible) g.face(eye);
  }

  hidePath(): void {
    if (this.path.length === 0) return;
    this.path.length = 0;
    this.watched.visible = this.unwatched.visible = this.gaps.visible = false;
    for (const g of this.ghosts) g.hide();
  }

  /** Where the ball was when the head left it: the solid dot at the head of the dashed line. */
  showMarker(at: V3, eye: V3): void {
    this.marker.visible = true;
    this.marker.transform.setWorldPosition(toVec(at));
    this.marker.transform.setWorldRotation(facing(sub(eye, at)));
    this.marker.transform.setWorldScale(vec3.one().uniformScale(MARK));
  }

  /** At the edge of the view, 1 m away, pointing to something outside it. */
  showArrow(head: Head, target: V3): void {
    const s = seen(head, target);
    const n = Math.max(1e-3, Math.hypot(s.x / HALF_WIDTH, s.y / HALF_HEIGHT));
    const at = unseen(head, (s.x / n) * 0.86, (s.y / n) * 0.86, 100);
    const flat = quat.lookAt(toVec(scale(head.forward, -1)), toVec(head.up));
    this.arrow.visible = true;
    this.arrow.transform.setWorldPosition(toVec(at));
    this.arrow.transform.setWorldRotation(flat.multiply(quat.angleAxis(Math.atan2(s.y, s.x), vec3.forward())));
    this.arrow.transform.setWorldScale(vec3.one().uniformScale(1.7));
  }

  /**
   * `rows` holds caught or missed for each throw, before first. The rows, with their names, are centred on `middle`.
   * After `seconds` only the first balls have come.
   */
  showResults(middle: V3, toWall: V3, rows: boolean[][], seconds: number): void {
    this.results.enabled = true;
    const t = this.results.getTransform();
    t.setWorldPosition(toVec(add(middle, scale(toWall, -RESULT_BALL - 1))));
    t.setWorldRotation(facing(scale(toWall, -1)));
    const wide = (text: Text): number => {
      const b = text.getBoundingBox();
      return (b.right - b.left) * text.getTransform().getLocalScale().x;
    };
    const balls = 4 * RESULT_STEP + 2 * RESULT_BALL;
    const left = (Math.max(...this.names.map(wide)) + NAME_GAP - balls) / 2;
    const grown = (n: number): number => easeOut((seconds - n * NEXT_BALL) / GROW);
    rows.forEach((row, r) => {
      const y = (0.5 - r) * RESULT_STEP;
      const first = rows.slice(0, r).reduce((n, before) => n + before.length, 0);
      this.names[r].getTransform().setLocalPosition(new vec3(left - NAME_GAP, y, 0));
      fadeText(this.names[r], grown(first));
      this.tokens[r].forEach((token, i) => {
        const size = i < row.length ? grown(first + i) : 0;
        token.caught.visible = size > 0 && row[i];
        token.missed.visible = size > 0 && !row[i];
        for (const d of [token.caught, token.missed]) {
          d.transform.setLocalPosition(new vec3(left + RESULT_BALL + i * RESULT_STEP, y, 0));
          d.transform.setLocalScale(vec3.one().uniformScale(RESULT_BALL * size));
        }
      });
    });
  }
}
