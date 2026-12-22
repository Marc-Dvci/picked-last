// Everything the wearer sees except the words and the buttons: a school gym's red ball, yellow court lines, chalk path.

import type { FollowTrace } from "../Core/Looking";
import { V3, add, scale, sub } from "../Core/Vec3";
import { Drawn, hex } from "./Drawn";
import { arrow, clock, dashes, empty, ring, seams, sphere, tube } from "./Shapes";
import { HALF_HEIGHT, HALF_WIDTH, Head, seen, unseen } from "./View";
import { facing, toVec } from "./Words";

const RED = hex("#E5392F");
/** The display adds light, so the shaded side needs some of its own to stay red. */
const GLOW = new vec3(0.36, 0.035, 0.025);
const SEAM = hex("#FF9A8C");
const YELLOW = hex("#FFD23F");
const CHALK = hex("#F4F1EA");
const ORANGE = hex("#FF8A1F");
/** Half the width of the path, cm. */
const PATH = 0.75;
const RESULT_BALL = 2.8;
const RESULT_STEP = 8;

export class Scenery {
  readonly root: SceneObject;
  readonly ball: Drawn;
  readonly spot: Drawn;
  readonly spotFill: Drawn;
  readonly ring: Drawn;
  readonly watched: Drawn;
  readonly unwatched: Drawn;
  readonly marker: Drawn;
  readonly arrow: Drawn;
  readonly results: SceneObject;
  /** Two rows of five: before on top, after below. */
  readonly tokens: { caught: Drawn; missed: Drawn }[][] = [];
  private readonly seam: Drawn;
  private spotSize = 0;
  private fill = -1;
  private ringBand = 0;
  private spin = 0;

  constructor(parent: SceneObject, flat: Material, rubber: Material) {
    this.root = parent;
    this.spot = new Drawn(parent, "Spot", flat, YELLOW, 2);
    this.spotFill = new Drawn(parent, "Spot Fill", flat, YELLOW, 1);
    this.spotFill.opacity = 0.8;
    this.ball = new Drawn(parent, "Ball", rubber, RED, 5, sphere());
    this.ball.glow(GLOW);
    this.seam = new Drawn(this.ball.object, "Seam", flat, SEAM, 6, seams());
    this.seam.visible = true;
    this.ring = new Drawn(parent, "Ball Ring", flat, YELLOW, 7);
    this.watched = new Drawn(parent, "Path Watched", flat, CHALK, 8);
    this.unwatched = new Drawn(parent, "Path Not Watched", flat, ORANGE, 9);
    this.marker = new Drawn(parent, "Looked Away Mark", flat, CHALK, 10, ring(2.4, 3.2));
    this.arrow = new Drawn(parent, "Edge Arrow", flat, YELLOW, 11, arrow());
    this.results = global.scene.createSceneObject("Results");
    this.results.setParent(parent);
    for (const row of ["Before", "After"]) {
      this.tokens.push([1, 2, 3, 4, 5].map((n) => {
        const caught = new Drawn(this.results, row + " " + n + " Caught", rubber, RED, 5, sphere(20, 12));
        const missed = new Drawn(this.results, row + " " + n + " Missed", flat, RED, 5, ring(0.8, 1));
        caught.glow(GLOW);
        for (const d of [caught, missed]) d.transform.setLocalScale(vec3.one().uniformScale(RESULT_BALL));
        return { caught, missed };
      }));
    }
    this.results.enabled = false;
  }

  hideAll(): void {
    for (const d of [this.ball, this.spot, this.spotFill, this.ring, this.watched, this.unwatched, this.marker, this.arrow]) d.visible = false;
    this.results.enabled = false;
  }

  showBall(at: V3, radius: number, turn: number): void {
    this.ball.visible = true;
    this.spin += turn;
    this.ball.transform.setWorldPosition(toVec(at));
    this.ball.transform.setWorldScale(vec3.one().uniformScale(radius));
    // Tilted, so both seams show, and rolling as it flies.
    this.ball.transform.setWorldRotation(quat.fromEulerAngles(0.5 + this.spin, 0.6, 0.25));
  }

  /** `size` is the spot's width in cm. */
  showSpot(at: V3, toWall: V3, size: number, fill: number): void {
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
    this.spotFill.transform.setWorldScale(vec3.one().uniformScale(size / 2 - line * 1.8));
  }

  /** The spot's width as drawn, cm. */
  get spotWidth(): number {
    return this.spotSize;
  }

  /** Twice as wide as the ball; its line gets thinner as well as fainter. */
  showRing(at: V3, eye: V3, radius: number, strength: number): void {
    const band = 0.1 + 0.16 * strength;
    if (band !== this.ringBand) {
      this.ringBand = band;
      this.ring.set(ring(2 - band, 2));
    }
    this.ring.visible = true;
    this.ring.opacity = strength;
    this.ring.transform.setWorldPosition(toVec(at));
    this.ring.transform.setWorldRotation(facing(sub(eye, at)));
    this.ring.transform.setWorldScale(vec3.one().uniformScale(radius));
  }

  /** The way the ball came back: solid where it was watched, dashed where it was not. */
  showPath(trace: FollowTrace): void {
    const solid = empty();
    const broken = empty();
    for (const s of trace.stretches()) {
      if (s.onBall) tube(solid, s.points, PATH);
      else for (const d of dashes(s.points, 4, 3.5)) tube(broken, d, PATH);
    }
    this.watched.set(solid);
    this.unwatched.set(broken);
    this.watched.visible = solid.indices.length > 0;
    this.unwatched.visible = broken.indices.length > 0;
  }

  showMarker(at: V3, eye: V3): void {
    this.marker.visible = true;
    this.marker.transform.setWorldPosition(toVec(at));
    this.marker.transform.setWorldRotation(facing(sub(eye, at)));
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

  /** `rows` holds caught or missed for each throw, before first. `top` is the middle of the first row. */
  showResults(top: V3, toWall: V3, k: number, rows: boolean[][]): void {
    this.results.enabled = true;
    const t = this.results.getTransform();
    t.setWorldPosition(toVec(add(top, scale(toWall, -RESULT_BALL * k - 1))));
    t.setWorldRotation(facing(scale(toWall, -1)));
    t.setWorldScale(new vec3(k, k, k));
    rows.forEach((row, r) => {
      this.tokens[r].forEach((token, i) => {
        token.caught.visible = i < row.length && row[i];
        token.missed.visible = i < row.length && !row[i];
        for (const d of [token.caught, token.missed]) d.transform.setLocalPosition(new vec3((i - 2) * RESULT_STEP, -r * RESULT_STEP, 0));
      });
    });
  }
}

/** Height of the two rows from the middle of the first to the middle of the second, cm at 2 m. */
export const RESULT_ROWS = RESULT_STEP;
export const RESULT_RADIUS = RESULT_BALL;
