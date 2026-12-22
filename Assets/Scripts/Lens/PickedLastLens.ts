// Picked Last: passes the head, the palms and the time to the Core's Lesson, and draws the view it returns.
// The rules, the numbers and the sentences are all in ../Core. This file only decides where things go.

import { Lesson, LessonView, Level, TEST_THROWS } from "../Core/Lesson";
import type { Place } from "../Core/Lesson";
import { STAND_AT, Standing, Wall, standing } from "../Core/Standing";
import { V3, add, angleDeg, distance, dot, scale, sub, v3 } from "../Core/Vec3";
import { Pinches, Source } from "./Pinches";
import { RealBallButtons } from "./RealBallButtons";
import { RESULTS_HIGH, Scenery } from "./Scenery";
import { Blob, Circle, Head, clearPlace, headAt, inView, outlines, overlap, seen, unseen } from "./View";
import { WallFinder } from "./WallFinder";
import { WRAPS, Words } from "./Words";

/**
 * Where the ball waits before a hand takes it, from the eyes: towards the wall, to the right, down. At arm's length,
 * where a right hand would hold it, as low and as far to the right as the view of someone facing the spot allows.
 */
const READY = { ahead: 68, right: 10.8, down: 10.4 };
/** From the edge of the spot to the words, cm at 2 m. */
const WORDS_GAP = 4;
/** With no spot to sit beside, the words keep the place they have beside the first one. */
const FIRST_SPOT = 24;
/** From the words of the results to the rows of balls, cm at 2 m. */
const RESULTS_GAP = 6;

/** Air between the words and what they keep clear of, view coordinates: when a place is chosen, and before it is given up. */
const CLEAR = 0.7;
const STILL_CLEAR = 0.2;
/** Seconds something may cover the words before they move away from it. */
const PATIENCE = 0.12;
/** The edge of the view may push the words this far from their place, view coordinates, and the head is still below this speed, degrees/s. */
const PUSHED = 3;
const STILL = 15;
/** Pictures hang at eye level or lower: from this far below the spot upwards the wall is taken to be plain, cm. */
const PLAIN_FROM = 34;

/** Longest step the lesson takes at once, s, so the ball cannot jump through the hands in a slow frame. */
const STEP = 1 / 60;

const plain = (p: vec3): V3 => v3(p.x, p.y, p.z);

@component
export class PickedLastLens extends BaseScriptComponent {
  @ui.group_start("Wall")
  @input
  @hint("On: the plane of the Stand-in Wall object. Off: World Query straight ahead of the head.")
  useStandInWall: boolean = true;

  @input
  @hint("Its position is a point on the wall; its +z side faces the room.")
  standInWall!: SceneObject;
  @ui.group_end

  @ui.group_start("Look")
  @input
  @hint("Unlit, alpha blended, two sided: spot, ring, path, arrow")
  flat!: Material;

  @input
  @hint("Unlit, with the brightness texture: the ball")
  rubber!: Material;
  @ui.group_end

  @ui.group_start("Tests only")
  @input
  @hint("Use the pose below instead of the real head")
  headOverride: boolean = false;

  @input
  @hint("Cm")
  headEye: vec3 = new vec3(0, 0, -300);

  @input
  @hint("Degrees, right is positive")
  headYaw: number = 0;

  @input
  @hint("Degrees, up is positive")
  headPitch: number = 0;

  @input
  @hint("The ball always comes back to the same side")
  fixedRandom: boolean = false;

  @input
  @hint("0 is far left, 0.5 the middle, 1 far right")
  randomValue: number = 0.5;

  @input
  @hint("How fast the lesson's clock runs; 1 is real time")
  clockSpeed: number = 1;
  @ui.group_end

  lesson: Lesson | null = null;
  view: LessonView | null = null;
  stand: Standing | null = null;
  head: Head = headAt(v3(0, 0, 0), 0, 0);
  scenery!: Scenery;
  words!: Words;
  buttons!: RealBallButtons;

  private camera!: Transform;
  private pinches!: Pinches;
  private readonly finder = new WallFinder();
  private place: Place | null = null;
  private held: Source | null = null;
  private heldAt: V3 = v3(0, 0, 0);
  private ready: V3 = v3(0, 0, 0);
  /** The level of the ball in the air: the lesson may move on a level the moment it lands. */
  private thrown: Level | null = null;
  /** After a throw: where the words stand in the room, and for how long something has covered them. */
  private placed: V3 | null = null;
  private coveredFor = 0;
  /** Whether what they are about was in view when they were put there. */
  private besideIt = false;
  private facedLast: V3 = v3(0, 0, 0);
  private floating: V3 | null = null;
  /** Seconds the results have been up. */
  private resultsFor = 0;

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.begin());
  }

  private begin(): void {
    this.camera = this.findCamera();
    this.pinches = new Pinches();
    const root = this.getSceneObject();
    this.scenery = new Scenery(root, this.flat, this.rubber);
    this.words = new Words(root);
    this.buttons = new RealBallButtons(
      root,
      () => this.lesson?.realBall(true),
      () => this.lesson?.realBall(false),
      () => this.finish(),
    );
    this.createEvent("UpdateEvent").bind(() => this.tick());
  }

  /** Back to finding the place to stand. */
  restart(): void {
    this.lesson = null;
    this.view = null;
    this.place = null;
    this.held = null;
    this.thrown = null;
    this.placed = null;
    this.scenery.hideAll();
    this.buttons.hide();
    this.words.hide();
  }

  private finish(): void {
    this.lesson?.finish();
    this.setReady();
  }

  private tick(): void {
    const dt = getDeltaTime();
    this.head = this.readHead();
    const pinches = this.pinches.poll(dt);
    if (this.lesson) this.teach(this.lesson, pinches, dt * this.clockSpeed);
    else this.findPlace(pinches.some((p) => p.started));
    this.words.tick(dt * this.clockSpeed);
  }

  private readHead(): Head {
    if (this.headOverride) return headAt(plain(this.headEye), this.headYaw, this.headPitch);
    const t = this.camera;
    return { eye: plain(t.getWorldPosition()), forward: plain(t.back), right: plain(t.right), up: plain(t.up) };
  }

  // Before the lesson: where to stand.

  private findPlace(pinched: boolean): void {
    const { eye, forward } = this.head;
    const wall = this.findWall();
    if (!wall) {
      this.askForWall();
      return;
    }
    this.floating = null;
    const s = standing(eye, wall);
    this.stand = s;
    if (s.ready && pinched) {
      this.place = s.place;
      this.lesson = new Lesson(s.place, () => (this.fixedRandom ? this.randomValue : Math.random()));
      this.finder.stop();
      this.setReady();
      this.teach(this.lesson, [], 0);
      return;
    }
    this.words.say(s.title, s.detail, true);
    this.words.onWall(s.place.spot, s.place.toWall, 0, s.distance);
  }

  private findWall(): Wall | null {
    if (this.useStandInWall) {
      const t = this.standInWall.getTransform();
      return { point: plain(t.getWorldPosition()), normal: plain(t.forward) };
    }
    this.finder.look(this.head.eye, this.head.forward);
    return this.finder.wall;
  }

  /** No wall ahead yet: only the first line, since there is no distance to give. It hangs still in the room. */
  private askForWall(): void {
    const { eye, forward } = this.head;
    if (!this.floating || !inView(this.head, this.floating, 0.7)) this.floating = add(eye, scale(forward, STAND_AT));
    this.stand = null;
    const far = standing(eye, { point: add(eye, scale(forward, 10 * STAND_AT)), normal: scale(forward, -1) });
    this.words.say(far.title, "", true);
    this.words.at(this.head, this.floating);
  }

  // The lesson.

  private teach(lesson: Lesson, pinches: { source: Source; started: boolean }[], dt: number): void {
    const { eye, forward } = this.head;
    for (const p of pinches) {
      if (p.started && lesson.phase === "shown") {
        lesson.next();
        this.setReady();
        break;
      }
      if (p.started && !this.held && this.hasBall(lesson)) this.held = p.source;
      else if (!p.started && this.held === p.source) this.letGo(lesson);
    }
    if (this.held) {
      if (this.pinches.gone(this.held)) this.held = null;
      else this.heldAt = this.pinches.palm(this.held) ?? (this.held === "mouse" ? this.ready : this.heldAt);
    }
    const before = lesson.phase;
    const palms = this.pinches.palms();
    const steps = Math.max(1, Math.ceil(dt / STEP));
    let view = lesson.update({ dt: dt / steps, eye, forward, palms });
    for (let i = 1; i < steps; i++) view = lesson.update({ dt: dt / steps, eye, forward, palms });
    this.view = view;
    this.draw(lesson, view, before === "flying" && view.phase === "shown", dt);
  }

  private hasBall(lesson: Lesson): boolean {
    return lesson.phase === "aim" && lesson.part !== "real" && lesson.part !== "results";
  }

  private letGo(lesson: Lesson): void {
    const level = lesson.current;
    if (lesson.release(this.heldAt, this.head.eye)) this.thrown = level;
    this.held = null;
  }

  private setReady(): void {
    this.held = null;
    this.thrown = null;
    this.placed = null;
    if (!this.place) return;
    const w = this.place.toWall;
    const e = this.head.eye;
    this.ready = v3(e.x + w.x * READY.ahead - w.z * READY.right, e.y - READY.down, e.z + w.z * READY.ahead + w.x * READY.right);
  }

  private draw(lesson: Lesson, view: LessonView, landed: boolean, dt: number): void {
    const s = this.scenery;
    const place = this.place as Place;
    const { eye } = this.head;
    const aiming = view.phase === "aim";
    const flying = view.phase === "flying";
    const back = flying && view.ball !== null && view.ball.leg !== "out";
    const level = this.thrown ?? view.level;
    s.run(dt);

    if (view.ball && !aiming) s.showBall(view.ball.position, level.ballRadius, flying ? dt * 5 * level.pace : 0, eye);
    else if (this.hasBall(lesson)) s.showBall(this.held ? this.heldAt : this.ready, level.ballRadius, 0, eye);
    else s.ball.visible = false;

    if (aiming && level.spot > 0) s.showSpot(place.spot, place.toWall, level.spot, view.spotFill);
    else s.spot.visible = s.spotFill.visible = false;

    if (back && level.ring > 0 && view.ball) s.showRing(view.ball.position, eye, level.ballRadius, level.ring);
    else s.ring.visible = false;

    if (back && view.ball && !inView(this.head, view.ball.position)) s.showArrow(this.head, view.ball.position);
    else s.arrow.visible = false;

    const taught = view.phase === "shown" && view.part === "training";
    if (landed && taught && view.trace && view.ball) s.showPath(view.trace, level.ballRadius, view.ball.position, eye);
    else if (taught) s.facePath(eye);
    else s.hidePath();
    const mark = taught && view.last && view.last.lookedAway ? view.last.lookedAway.position : null;
    if (mark) s.showMarker(mark, eye);
    else s.marker.visible = false;

    if (view.part === "real") this.buttons.show(eye, place.toWall);
    else this.buttons.hide();

    if (view.part === "results") this.drawResults(lesson, view, dt);
    else {
      s.results.enabled = false;
      this.resultsFor = 0;
      this.drawWords(view, level, mark, dt);
    }
  }

  private wordsGap(spot: number, far: number): number {
    return ((spot / 2 + WORDS_GAP) * far) / STAND_AT;
  }

  private drawWords(view: LessonView, level: Level, mark: V3 | null, dt: number): void {
    const place = this.place as Place;
    const changed = this.words.say(view.title, view.detail);
    if (view.phase === "aim") {
      const far = Math.abs(distance(v3(place.spot.x, 0, place.spot.z), v3(this.head.eye.x, 0, this.head.eye.z)));
      this.words.onWall(place.spot, place.toWall, this.wordsGap(level.spot || FIRST_SPOT, STAND_AT), Math.max(100, far));
    } else if (view.phase === "shown" && view.ball) {
      if (changed) this.placed = null;
      const things = outlines(this.head, this.inTheWay(view, view.ball.position, level));
      const nearIt = inView(this.head, mark ?? view.ball.position);
      if (!this.placed || (dt > 0 && this.mustMove(this.placed, things, nearIt, dt))) {
        this.coveredFor = 0;
        this.besideIt = nearIt;
        this.placed = this.findRoom(view, view.ball.position, mark, things);
        this.words.fadeIn();
      }
      this.facedLast = this.head.forward;
      this.words.at(this.head, this.placed);
    }
  }

  /** The words keep still until something covers them, or the head comes to rest where they are out of place. */
  private mustMove(placed: V3, things: Circle[], nearIt: boolean, dt: number): boolean {
    const p = this.words.inside(this.head, placed);
    this.coveredFor = overlap(p.x, p.y, this.words.size, things, STILL_CLEAR) > 0 ? this.coveredFor + dt : 0;
    if (this.coveredFor > PATIENCE) return true;
    if (angleDeg(this.facedLast, this.head.forward) > STILL * dt) return false;
    const s = seen(this.head, placed);
    return (nearIt && !this.besideIt) || s.depth <= 0 || Math.hypot(s.x - p.x, s.y - p.y) > PUSHED;
  }

  /** What the words must never be behind: both hands, the ball, and the path when it shows. */
  private inTheWay(view: LessonView, ball: V3, level: Level): Blob[] {
    const out = this.pinches.outline();
    out.push({ at: ball, r: level.ballRadius });
    if (view.part === "training") out.push(...this.scenery.path);
    return out;
  }

  /** The clear place nearest to what the words are about: above a caught ball, and over plain wall if there is a choice. */
  private findRoom(view: LessonView, ball: V3, mark: V3 | null, things: Circle[]): V3 {
    const about = seen(this.head, this.subject(view, ball, mark));
    const caught = view.last !== null && view.last.caught;
    const high = seen(this.head, ball).y;
    const pictures = this.overPictures();
    let best = { x: 0, y: 0, covered: Infinity, cost: Infinity };
    let width = WRAPS[0];
    for (const w of WRAPS) {
      const box = this.words.fit(w);
      const p = clearPlace(box, things, CLEAR, (x, y) => {
        const dx = Math.max(0, Math.abs(about.x - x) - box.w / 2);
        const dy = Math.max(0, Math.abs(about.y - y) - box.h / 2);
        const low = y - box.h / 2;
        // On few lines and to the right of it, all else being equal.
        return 0.6 * box.lines + 0.3 * Math.sqrt(dx * dx + dy * dy) + (x < about.x ? 0.5 : 0) + (caught && low < high ? 12 : 0) + pictures(x, low);
      });
      if (p.cost < best.cost) {
        best = p;
        width = w;
      }
    }
    this.words.wrap(width);
    return unseen(this.head, best.x, best.y, Math.max(45, Math.min(200, about.depth)));
  }

  /** The place where the wearer looked away, or the ball; when that is out of view, the end of the path that is in it. */
  private subject(view: LessonView, ball: V3, mark: V3 | null): V3 {
    const path = view.trace ? view.trace.samples.map((s) => s.position) : [];
    for (const p of [mark ?? ball, ...path.reverse()]) if (inView(this.head, p)) return p;
    return add(this.head.eye, scale(this.head.forward, 80));
  }

  /** For a point of the view: 0 on the plain part of the wall, and growing as it falls lower where pictures hang. */
  private overPictures(): (x: number, y: number) => number {
    const { spot, toWall } = this.place as Place;
    const { eye, forward, right, up } = this.head;
    const far = dot(sub(spot, eye), toWall);
    const edge = spot.y - PLAIN_FROM - eye.y;
    const [f, r, u] = [dot(forward, toWall), dot(right, toWall) / 100, dot(up, toWall) / 100];
    return (x, y) => {
      const ahead = f + r * x + u * y;
      if (ahead < 0.01) return 0;
      const low = edge - ((forward.y + (up.y / 100) * y) * far) / ahead;
      return low > 0 ? 6 + 0.1 * low : 0;
    };
  }

  private drawResults(lesson: Lesson, view: LessonView, dt: number): void {
    const place = this.place as Place;
    this.words.say(view.title, view.detail, true);
    this.resultsFor += dt;
    const words = (this.words.size.h * STAND_AT) / 100;
    const top = place.spot.y + (words + RESULTS_GAP + RESULTS_HIGH) / 2;
    this.words.onWall(v3(place.spot.x, top - words / 2, place.spot.z), place.toWall, 0, STAND_AT);
    const caught = (part: "before" | "after"): boolean[] => lesson.throws.filter((t) => t.part === part).slice(0, TEST_THROWS).map((t) => t.caught);
    const middle = v3(place.spot.x, top - words - RESULTS_GAP - RESULTS_HIGH / 2, place.spot.z);
    this.scenery.showResults(middle, place.toWall, [caught("before"), caught("after")], this.resultsFor);
  }

  private findCamera(): Transform {
    for (let i = 0; i < global.scene.getRootObjectsCount(); i++) {
      const object = global.scene.getRootObject(i);
      if (object.getComponent("Component.Camera") && object.getComponent("Component.DeviceTracking")) return object.getTransform();
    }
    throw new Error("PickedLastLens needs the camera with Device Tracking");
  }
}
