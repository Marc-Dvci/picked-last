// Picked Last: passes the head, the palms and the time to the Core's Lesson, and draws the view it returns.
// The rules, the numbers and the sentences are all in ../Core. This file only decides where things go.

import { Lesson, LessonView, Level, TEST_THROWS } from "../Core/Lesson";
import type { Place } from "../Core/Lesson";
import { STAND_AT, Standing, Wall, standing } from "../Core/Standing";
import { V3, add, distance, scale, v3 } from "../Core/Vec3";
import { Pinches, Source } from "./Pinches";
import { RealBallButtons } from "./RealBallButtons";
import { RESULT_RADIUS, RESULT_ROWS, Scenery } from "./Scenery";
import { Head, beside, headAt, inView, seen } from "./View";
import { WallFinder } from "./WallFinder";
import { Words, toVec } from "./Words";

/** Where the ball waits before a hand takes it, from the eyes: towards the wall, to the right, down. Within reach. */
const READY = { ahead: 62, right: 6, down: 9 };
/** From the edge of the spot to the words, cm at 2 m. */
const WORDS_GAP = 4;
/** With no spot to sit beside, the words keep the place they have beside the first one. */
const FIRST_SPOT = 24;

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
  @hint("Lit and matt: the ball")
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
  /** From the mark or the ball to the words, in view coordinates: where they are and where they are going. */
  private offset: { x: number; y: number } | null = null;
  private room: { x: number; y: number } = { x: 0, y: 0 };
  private pointSeen = false;
  private floating: V3 | null = null;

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
    this.offset = null;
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
    this.words.say(s.title, s.detail);
    this.words.onWall(s.place.spot, s.place.toWall, this.wordsGap(FIRST_SPOT, s.distance), s.distance);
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
    this.words.say(far.title, "");
    this.words.near(this.head, this.floating, { x: 0, y: 0 });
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
    this.offset = null;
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

    if (view.ball && !aiming) s.showBall(view.ball.position, level.ballRadius, flying ? dt * 5 * level.pace : 0);
    else if (this.hasBall(lesson)) s.showBall(this.held ? this.heldAt : this.ready, level.ballRadius, 0);
    else s.ball.visible = false;

    if (aiming && level.spot > 0) s.showSpot(place.spot, place.toWall, level.spot, view.spotFill);
    else s.spot.visible = s.spotFill.visible = false;

    if (back && level.ring > 0 && view.ball) s.showRing(view.ball.position, eye, level.ballRadius, level.ring);
    else s.ring.visible = false;

    if (back && view.ball && !inView(this.head, view.ball.position)) s.showArrow(this.head, view.ball.position);
    else s.arrow.visible = false;

    const taught = view.phase === "shown" && view.part === "training";
    if (landed && taught && view.trace) s.showPath(view.trace);
    if (!taught) s.watched.visible = s.unwatched.visible = false;
    const mark = taught && view.last && view.last.lookedAway ? view.last.lookedAway.position : null;
    if (mark) s.showMarker(mark, eye);
    else s.marker.visible = false;

    if (view.part === "real") this.buttons.show(eye, place.toWall);
    else this.buttons.hide();

    if (view.part === "results") this.drawResults(lesson, view);
    else {
      s.results.enabled = false;
      this.drawWords(view, level, mark);
    }
  }

  private wordsGap(spot: number, far: number): number {
    return ((spot / 2 + WORDS_GAP) * far) / STAND_AT;
  }

  private drawWords(view: LessonView, level: Level, mark: V3 | null): void {
    const place = this.place as Place;
    const changed = this.words.say(view.title, view.detail);
    if (view.phase === "aim") {
      const far = Math.abs(distance(v3(place.spot.x, 0, place.spot.z), v3(this.head.eye.x, 0, this.head.eye.z)));
      this.words.onWall(place.spot, place.toWall, this.wordsGap(level.spot || FIRST_SPOT, STAND_AT), Math.max(100, far));
    } else if (view.phase === "shown" && view.ball) {
      const point = mark ?? view.ball.position;
      const visible = inView(this.head, point);
      if (changed || !this.offset || visible !== this.pointSeen) {
        this.pointSeen = visible;
        // Out of view, the words wait at the edge nearest to the point.
        this.room = visible ? this.findRoom(point, view, level, mark !== null) : { x: 0, y: 0 };
        if (changed || !this.offset) this.offset = { ...this.room };
      }
      const k = Math.min(1, getDeltaTime() * 10);
      this.offset.x += (this.room.x - this.offset.x) * k;
      this.offset.y += (this.room.y - this.offset.y) * k;
      this.words.near(this.head, point, this.offset);
    }
  }

  /** Beside the mark or the ball, clear of the hands and the path. Chosen when it comes into view, so the words hold still. */
  private findRoom(point: V3, view: LessonView, level: Level, marked: boolean): { x: number; y: number } {
    const ball = (view.ball as { position: V3 }).position;
    const at = seen(this.head, point);
    const wide = (r: number, depth: number): number => (100 * r) / Math.max(20, depth);
    const circle = (p: V3, r: number): { x: number; y: number; r: number } => {
      const q = seen(this.head, p);
      return { x: q.x, y: q.y, r: q.depth > 0 ? wide(r, q.depth) : 0 };
    };
    const avoid = this.pinches.covered().map((p) => circle(p, 5));
    avoid.push(circle(ball, level.ballRadius));
    const path: { x: number; y: number }[] = [];
    if (view.part === "training" && view.trace) {
      for (const q of view.trace.samples) {
        const p = seen(this.head, q.position);
        if (p.depth > 0) path.push(p);
      }
    }
    return beside(at, wide(marked ? 3.2 : level.ballRadius, at.depth) + 1.6, this.words.size, avoid, path);
  }

  private drawResults(lesson: Lesson, view: LessonView): void {
    const place = this.place as Place;
    this.words.say(view.title, view.detail, true);
    const k = STAND_AT / 100;
    const rows = RESULT_ROWS + 2 * RESULT_RADIUS;
    const gap = 5;
    const words = this.words.size.h * k;
    const top = place.spot.y + (words + gap + rows) / 2;
    this.words.onWall(v3(place.spot.x, top - words / 2, place.spot.z), place.toWall, 0, STAND_AT);
    const caught = (part: "before" | "after"): boolean[] => lesson.throws.filter((t) => t.part === part).slice(0, TEST_THROWS).map((t) => t.caught);
    this.scenery.showResults(v3(place.spot.x, top - words - gap - RESULT_RADIUS, place.spot.z), place.toWall, 1, [caught("before"), caught("after")]);
  }

  private findCamera(): Transform {
    for (let i = 0; i < global.scene.getRootObjectsCount(); i++) {
      const object = global.scene.getRootObject(i);
      if (object.getComponent("Component.Camera") && object.getComponent("Component.DeviceTracking")) return object.getTransform();
    }
    throw new Error("PickedLastLens needs the camera with Device Tracking");
  }
}
