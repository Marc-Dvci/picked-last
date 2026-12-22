// The lesson: five throws with no help, training with marks that fade, a real ball, five throws with no help.
// Every number and every sentence the wearer sees comes from here. The Lens feeds it and draws what it returns.

import { BallState, Flight, ballAt, planFlight } from "./Flight";
import { ClosestApproach, HandGap, Hold, Palms, holding } from "./Hands";
import { BALL_LIMIT_DEG, FollowTrace, LookSample, SPOT_LIMIT_DEG, SpotHold, offTargetDeg } from "./Looking";
import { V3, v3 } from "./Vec3";

export type Part = "before" | "training" | "real" | "after" | "results";
export type Phase = "aim" | "flying" | "shown";

export interface Level {
  pace: number;
  ballRadius: number;
  /** Size of the spot, cm across; 0 hides it. */
  spot: number;
  /** Strength of the ring round the ball, 0 to 1. */
  ring: number;
}

export const LEVELS: Level[] = [
  { pace: 0.5, ballRadius: 7, spot: 24, ring: 1 },
  { pace: 0.65, ballRadius: 6, spot: 16, ring: 0.7 },
  { pace: 0.8, ballRadius: 5, spot: 10, ring: 0.35 },
  { pace: 1, ballRadius: 4, spot: 6, ring: 0 },
];

/** The ball used before and after training, so the two counts compare like with like. */
export const TEST_LEVEL: Level = { pace: 0.8, ballRadius: 5, spot: 0, ring: 0 };
/** With a real ball only the spot shows: the Lens cannot see the ball. */
export const REAL_LEVEL: Level = { pace: 1, ballRadius: 0, spot: 24, ring: 0 };
export const TEST_THROWS = 5;
/** Beside the two rows of results. */
export const ROW_NAMES: [string, string] = ["First five", "Last five"];
export const LOOK_SECONDS = 1.5;
export const FOLLOW_ENOUGH = 0.8;
export const UP_AFTER = 2;
export const DOWN_AFTER = 2;
/** How far to the side the ball may come back, cm, so it has to be watched. */
export const SIDE_SPREAD = 16;
/** And at least this far: a ball that comes straight at the face leaves a path that cannot be read. */
export const SIDE_LEAST = 8;

export interface Throw {
  part: Part;
  level: number;
  caught: boolean;
  hold: Hold;
  followed: number;
  lookedAway: LookSample | null;
  handGap: HandGap | null;
}

export interface Frame {
  dt: number;
  eye: V3;
  forward: V3;
  palms: Palms;
}

export interface Place {
  spot: V3;
  /** Direction from the catcher to the wall, level. */
  toWall: V3;
}

export interface Tally {
  throws: number;
  caught: number;
  followed: number;
}

export interface LessonView {
  part: Part;
  phase: Phase;
  level: Level;
  spotFill: number;
  canThrow: boolean;
  ball: BallState | null;
  last: Throw | null;
  trace: FollowTrace | null;
  title: string;
  detail: string;
}

export class Lesson {
  part: Part = "before";
  phase: Phase = "aim";
  level = 0;
  readonly throws: Throw[] = [];
  private readonly hold = new SpotHold(LOOK_SECONDS);
  private flight: Flight | null = null;
  private t = 0;
  private trace: FollowTrace | null = null;
  private closest = new ClosestApproach();
  private best: Hold = "none";
  private ball: BallState | null = null;
  private goodRun = 0;
  private missRun = 0;

  constructor(private readonly place: Place, private readonly random: () => number) {}

  get current(): Level {
    if (this.part === "real") return REAL_LEVEL;
    return this.part === "training" ? LEVELS[Math.min(this.level, LEVELS.length - 1)] : TEST_LEVEL;
  }

  get canThrow(): boolean {
    if (this.phase !== "aim" || this.part === "real" || this.part === "results") return false;
    return this.part !== "training" || this.hold.full;
  }

  /** The hand lets go of the ball. Returns false when it is not time to throw. */
  release(hand: V3, eye: V3): boolean {
    if (!this.canThrow) return false;
    this.flight = planFlight(hand, this.place.spot, this.catchPoint(eye), this.current.pace);
    this.t = 0;
    this.trace = new FollowTrace();
    this.closest = new ClosestApproach();
    this.best = "none";
    this.phase = "flying";
    this.ball = ballAt(this.flight, 0);
    return true;
  }

  update(f: Frame): LessonView {
    if (this.phase === "aim" && (this.part === "training" || this.part === "real")) {
      this.hold.update(f.dt, offTargetDeg(f.eye, f.forward, this.place.spot) <= SPOT_LIMIT_DEG);
    } else if (this.phase === "flying" && this.flight && this.trace) {
      this.fly(f, this.flight, this.trace);
    }
    return this.view();
  }

  /** On to the next throw, or the next part. */
  next(): void {
    if (this.phase !== "shown") return;
    this.phase = "aim";
    this.hold.reset();
    this.ball = null;
    const done = this.throws.filter((t) => t.part === this.part).length;
    if (this.part === "before" && done >= TEST_THROWS) this.part = "training";
    else if (this.part === "training" && this.level >= LEVELS.length) this.part = "real";
    else if (this.part === "after" && done >= TEST_THROWS) this.part = "results";
  }

  /** The wearer says how a real ball went; the Lens cannot see it. */
  realBall(caught: boolean): void {
    if (this.part !== "real") return;
    this.throws.push({ part: "real", level: -1, caught, hold: "none", followed: 0, lookedAway: null, handGap: null });
    this.hold.reset();
  }

  /** From the real ball, or straight from training, to the last five throws. */
  finish(): void {
    if (this.part !== "training" && this.part !== "real") return;
    this.part = "after";
    this.phase = "aim";
    this.ball = null;
  }

  tally(part: Part): Tally {
    const own = this.throws.filter((t) => t.part === part);
    const sum = own.reduce((a, t) => a + t.followed, 0);
    return { throws: own.length, caught: own.filter((t) => t.caught).length, followed: own.length ? sum / own.length : 0 };
  }

  private catchPoint(eye: V3): V3 {
    const way = this.random() * 2 - 1;
    const side = (way < 0 ? -1 : 1) * SIDE_LEAST + way * (SIDE_SPREAD - SIDE_LEAST);
    const n = this.place.toWall;
    // 50 cm ahead and 22 cm below the eyes: hands in front of the chest, where they can be seen.
    return v3(eye.x + n.x * 50 - n.z * side, eye.y - 22, eye.z + n.z * 50 + n.x * side);
  }

  private fly(f: Frame, flight: Flight, trace: FollowTrace): void {
    this.t += f.dt;
    const ball = ballAt(flight, this.t);
    this.ball = ball;
    if (ball.leg === "out") return;
    if (ball.leg === "back") {
      const onBall = offTargetDeg(f.eye, f.forward, ball.position) <= BALL_LIMIT_DEG;
      trace.add({ position: ball.position, untilCatch: ball.untilCatch, dt: f.dt, onBall });
    }
    this.closest.add(ball.position, f.palms);
    const hold = holding(ball.position, this.current.ballRadius, f.palms);
    if (hold === "both") return this.land("both");
    if (hold === "one") this.best = "one";
    if (ball.untilCatch < -0.15 / flight.pace) this.land(this.best);
  }

  private land(hold: Hold): void {
    const trace = this.trace as FollowTrace;
    const caught = hold === "both";
    this.throws.push({
      part: this.part,
      level: this.part === "training" ? this.level : -1,
      caught,
      hold,
      followed: trace.followed,
      lookedAway: trace.lookedAway(),
      handGap: caught ? null : this.closest.result(this.place.toWall),
    });
    this.phase = "shown";
    if (this.part !== "training") return;
    const good = caught && trace.followed >= FOLLOW_ENOUGH;
    this.goodRun = good ? this.goodRun + 1 : 0;
    this.missRun = caught ? 0 : this.missRun + 1;
    if (this.goodRun >= UP_AFTER) {
      this.level++;
      this.goodRun = 0;
    } else if (this.missRun >= DOWN_AFTER) {
      this.level = Math.max(0, this.level - 1);
      this.missRun = 0;
    }
  }

  private view(): LessonView {
    const last = this.phase === "shown" ? this.throws[this.throws.length - 1] : null;
    const words = say(this, last);
    return {
      part: this.part,
      phase: this.phase,
      level: this.current,
      spotFill: this.hold.fill,
      canThrow: this.canThrow,
      ball: this.ball,
      last,
      trace: this.phase === "shown" ? this.trace : null,
      title: words[0],
      detail: words[1],
    };
  }
}

const HANDS: Record<HandGap["where"], string> = {
  low: "too low",
  high: "too high",
  left: "too far left",
  right: "too far right",
  short: "too close to you",
};

/** One line to read first and at most one more. */
export function say(lesson: Lesson, last: Throw | null): [string, string] {
  if (lesson.part === "results") {
    const b = lesson.tally("before");
    const a = lesson.tally("after");
    return [
      "Caught " + b.caught + " of " + b.throws + ", then " + a.caught + " of " + a.throws,
      "Facing the ball: " + percent(b.followed) + ", then " + percent(a.followed),
    ];
  }
  if (lesson.part === "real") {
    const r = lesson.tally("real");
    return [r.throws ? "Real ball: caught " + r.caught + " of " + r.throws : "Now a real, soft ball", "Look at the spot, throw, follow it in."];
  }
  if (last) return verdict(last);
  if (lesson.phase === "flying") return ["", ""];
  const test = lesson.part === "before" || lesson.part === "after";
  if (test) {
    const n = lesson.tally(lesson.part).throws + 1;
    const before = n === 1 ? "Pinch the ball, then open your hand to throw." : "No help yet. Just throw and catch.";
    return ["Throw " + n + " of " + TEST_THROWS, lesson.part === "before" ? before : "No help this time."];
  }
  return lesson.canThrow ? ["Throw", "Then follow the ball into your hands."] : ["Look at the spot", "Count to two."];
}

function verdict(t: Throw): [string, string] {
  if (t.part === "before" || t.part === "after") return [t.caught ? "Caught" : "Missed", ""];
  if (t.lookedAway) {
    const s = Math.max(0, t.lookedAway.untilCatch).toFixed(1);
    return [t.caught ? "Caught" : "You looked away here", s + " s before it reached your hands"];
  }
  if (t.caught) return ["Caught", "You followed it all the way in."];
  if (t.hold === "one") return ["One hand on it", "You followed it. Bring both hands."];
  if (t.handGap) return ["You followed it", "Hands " + Math.round(t.handGap.gap) + " cm off: " + HANDS[t.handGap.where] + "."];
  return ["You followed it", "Bring your hands up in front of your chest."];
}

const percent = (x: number): string => Math.round(x * 100) + "%";
