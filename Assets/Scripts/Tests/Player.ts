// A simulated wearer for the scenarios: two LEAF hands and a head that can be turned, on the Lens as it is in the scene.
// It checks what is drawn, not only what the Core says.

import { LeafHandInteractor } from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor";
import { nextFrame } from "Leaf.lspkg/Utils/common/Utils";
import { IK } from "InteractionKit.lspkg/IK";
import { SIDE_LEAST } from "../Core/Lesson";
import type { LessonView, Part } from "../Core/Lesson";
import { DEG, V3, add, distance, length, scale, sub, v3 } from "../Core/Vec3";
import type { Drawn } from "../Lens/Drawn";
import { PickedLastLens } from "../Lens/PickedLastLens";
import { inView, seen } from "../Lens/View";
import { HandDriver } from "./HandDriver";

export const EYE = v3(0, 0, -300);
export const SPOT = v3(0, 10, -500);
/** Where the ball comes back to with the random source fixed at 0.5. */
export const CATCH = v3(SIDE_LEAST, -22, -350);
const REST: [V3, V3] = [v3(-17, -30, -352), v3(17, -30, -352)];

const plain = (p: vec3): V3 => v3(p.x, p.y, p.z);
export const drawnAt = (d: Drawn): V3 => plain(d.transform.getWorldPosition());

/** Where the head points while the ball is in the air. */
export type Look = (ball: V3, view: LessonView) => V3 | null;
export const follow: Look = (ball) => ball;

export interface Flown {
  /** Seconds from the wall to the end of the flight, in the lesson's time. */
  backTime: number;
  /** Closest the drawn ball came to the middle of the spot, cm. */
  nearestToSpot: number;
  /** Highest point of the way back, cm above the eye. */
  peak: number;
  ringSeen: boolean;
  ringOnWayOut: boolean;
  ringOpacity: number;
  /** Ring width divided by ball width. */
  ringRatio: number;
  spotSeen: boolean;
  arrowSeen: boolean;
  arrowInView: boolean;
}

export class Player {
  readonly lens: PickedLastLens;
  readonly hands = new HandDriver();

  constructor() {
    this.lens = Player.find();
  }

  private static find(): PickedLastLens {
    for (let i = 0; i < global.scene.getRootObjectsCount(); i++) {
      const c = global.scene.getRootObject(i).getComponent(PickedLastLens.getTypeName());
      if (c) return c as PickedLastLens;
    }
    throw new Error("PickedLastLens is not in the scene");
  }

  /** Starts the lesson with a pinch, 2 m from the wall. `part` skips ahead; the scenarios before it test the way there. */
  async begin(part: Part = "before", speed = 1): Promise<void> {
    this.lens.restart();
    this.lens.headOverride = true;
    this.lens.headEye = new vec3(EYE.x, EYE.y, EYE.z);
    this.lens.fixedRandom = true;
    this.lens.randomValue = 0.5;
    this.lens.clockSpeed = speed;
    this.lookAt(SPOT);
    await this.hands.cup(REST[0], REST[1], 100);
    await this.pinch();
    if (!this.lens.lesson) throw new Error("a pinch 2 m from the wall did not start the lesson");
    this.lens.lesson.part = part;
    await nextFrame();
    await nextFrame();
  }

  /** Gives the Lens back to the real head and to chance. */
  end(): void {
    this.lens.headOverride = false;
    this.lens.fixedRandom = false;
    this.lens.clockSpeed = 1;
    this.lens.restart();
  }

  get view(): LessonView {
    if (!this.lens.view) throw new Error("the lesson has not started");
    return this.lens.view;
  }

  get title(): string {
    return this.lens.words.object.enabled ? this.lens.words.title.text : "";
  }

  get detail(): string {
    return this.lens.words.object.enabled ? this.lens.words.detail.text : "";
  }

  lookAt(p: V3): void {
    const d = sub(p, EYE);
    this.lens.headYaw = Math.atan2(d.x, -d.z) / DEG;
    this.lens.headPitch = Math.asin(d.y / length(d)) / DEG;
  }

  async wait(seconds: number): Promise<void> {
    for (let t = 0; t < seconds; t += getDeltaTime()) {
      this.hands.stay();
      await nextFrame();
    }
  }

  async until(what: string, test: () => boolean, seconds = 4): Promise<void> {
    for (let t = 0; !test(); t += getDeltaTime()) {
      if (t > seconds) throw new Error("waited too long for " + what);
      this.hands.stay();
      await nextFrame();
    }
  }

  private gesture(name: "pinch" | "relaxed"): Promise<void> {
    return LeafHandInteractor.get("right").hand.makeGesture(name, undefined, 1);
  }

  async hold(): Promise<void> {
    await this.gesture("pinch");
    await nextFrame();
    await nextFrame();
  }

  async open(): Promise<void> {
    await this.gesture("relaxed");
    await nextFrame();
    await nextFrame();
  }

  async pinch(): Promise<void> {
    await this.hold();
    await this.open();
  }

  /** Both hands down and apart, away from the ball. */
  rest(): void {
    this.hands.place("left", v3(-40, -45, REST[0].z));
    this.hands.place("right", v3(40, -45, REST[1].z));
  }

  /** Puts both palms round a point, `gap` cm to each side of it. */
  cupAt(p: V3, gap: number): void {
    this.hands.place("left", add(p, v3(-gap, 0, 0)));
    this.hands.place("right", add(p, v3(gap, 0, 0)));
  }

  /** Pinch, open the hand, and see the ball to the end of its flight with the hands `off` the catch point. */
  async throwBall(look: Look, off: V3 | null = v3(0, 0, 0)): Promise<Flown> {
    const lens = this.lens;
    const s = lens.scenery;
    await this.hold();
    await this.open();
    if (this.view.phase !== "flying") throw new Error("the ball did not leave the hand");
    const out: Flown = {
      backTime: 0, nearestToSpot: Infinity, peak: -Infinity, ringSeen: false, ringOnWayOut: false, ringOpacity: 0, ringRatio: 0,
      spotSeen: false, arrowSeen: false, arrowInView: true,
    };
    const goal = off ? add(CATCH, off) : null;
    let hands: V3 | null = null;
    while (this.view.phase === "flying") {
      const view = this.view;
      const ball = drawnAt(s.ball);
      const back = view.ball !== null && view.ball.leg !== "out";
      if (!goal) this.rest();
      const target = look(ball, view);
      if (target) this.lookAt(target);
      if (goal) {
        // The hands come up over half a second and are there a little early, as a catcher's are. Early is in real time:
        // with the lesson's clock running fast, a slow frame must not make them late.
        const left = view.ball ? (view.ball.untilCatch - 0.15 * Math.max(1, lens.clockSpeed)) / 0.5 : 1;
        const k = 1 - Math.max(0, Math.min(1, left));
        const rest = v3(0, REST[0].y, REST[0].z);
        hands = v3(rest.x + (goal.x - rest.x) * k, rest.y + (goal.y - rest.y) * k, rest.z + (goal.z - rest.z) * k);
        this.cupAt(hands, 17 + (view.level.ballRadius + 2 - 17) * k);
      }
      out.nearestToSpot = Math.min(out.nearestToSpot, distance(ball, SPOT));
      if (s.spot.visible || s.spotFill.visible) out.spotSeen = true;
      if (back) {
        out.backTime += getDeltaTime() * lens.clockSpeed;
        out.peak = Math.max(out.peak, ball.y);
        if (s.ring.visible) {
          out.ringSeen = true;
          out.ringOpacity = s.ring.opacity;
          out.ringRatio = (2 * s.ring.transform.getWorldScale().x) / s.ball.transform.getWorldScale().x;
        }
        if (s.arrow.visible) {
          out.arrowSeen = true;
          out.arrowInView = out.arrowInView && inView(lens.head, drawnAt(s.arrow));
        }
      } else if (s.ring.visible) out.ringOnWayOut = true;
      await nextFrame();
    }
    await nextFrame();
    return out;
  }

  /** Faces the spot until it is full. */
  async face(): Promise<void> {
    this.lookAt(SPOT);
    await this.until("the spot to fill", () => this.view.canThrow);
  }

  wordsInView(): boolean {
    return this.lens.words.corners().every((p) => inView(this.lens.head, p));
  }

  /** Whether the words are wholly higher in the view than a point. */
  wordsAbove(p: V3): boolean {
    const { head, words } = this.lens;
    return words.corners().every((c) => seen(head, c).y > seen(head, p).y);
  }

  /** What touches the words as the wearer sees them: a bone of a hand, the drawn ball, a ghost or the line. "" when nothing does. */
  overWords(): string {
    const { head, words, scenery } = this.lens;
    if (!words.object.enabled) return "no words";
    const corners = words.corners().map((p) => seen(head, p));
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    const touches = (p: V3, r: number): boolean => {
      const s = seen(head, p);
      if (s.depth <= 0) return false;
      const dx = Math.max(Math.min(...xs) - s.x, 0, s.x - Math.max(...xs));
      const dy = Math.max(Math.min(...ys) - s.y, 0, s.y - Math.max(...ys));
      return Math.hypot(dx, dy) < (100 * r) / s.depth;
    };
    for (const side of ["left", "right"] as const) {
      const hand = IK.HandInputData.getHand(side);
      if (!hand.isTracked()) continue;
      // Along every bone, from the wrist to the tip of each finger.
      for (const finger of [hand.thumbFinger, hand.indexFinger, hand.middleFinger, hand.ringFinger, hand.pinkyFinger]) {
        let from = plain(hand.wrist.position);
        for (const joint of finger) {
          const to = plain(joint.position);
          for (const k of [0, 0.25, 0.5, 0.75, 1]) if (touches(add(from, scale(sub(to, from), k)), FINGER)) return side + " hand";
          from = to;
        }
      }
    }
    if (scenery.ball.visible && touches(drawnAt(scenery.ball), scenery.ball.transform.getWorldScale().x)) return "ball";
    for (const g of scenery.ghosts) {
      const p = g.transform.getWorldPosition();
      if (g.visible && touches(plain(p), g.transform.getWorldScale().x)) return "ghost";
    }
    if (scenery.watched.visible || scenery.unwatched.visible) {
      for (const p of this.view.trace?.samples ?? []) if (touches(p.position, 0.25)) return "line";
    }
    return "";
  }
}

/** Half as thick as the thinnest finger, cm. */
const FINGER = 0.8;

/** Runs a scenario's steps, and always gives the Lens back afterwards. */
export async function play(steps: (p: Player) => Promise<void>): Promise<void> {
  const p = new Player();
  try {
    await steps(p);
  } finally {
    p.end();
  }
}

/** One line of measurements for the log. */
export function report(id: string, f: Flown): void {
  const n = (x: number): string => x.toFixed(2);
  print("[Test] " + id + ": spot " + n(f.nearestToSpot) + " cm, peak " + n(f.peak) + " cm, back " + n(f.backTime) + " s, ring " + n(f.ringOpacity) + " x" + n(f.ringRatio) + ", arrow " + f.arrowSeen);
}
