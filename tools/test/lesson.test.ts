import { describe, expect, it } from "vitest";
import { FOLLOW_ENOUGH, LEVELS, Lesson, ROW_NAMES, SIDE_LEAST, SIDE_SPREAD, TEST_THROWS } from "../../Assets/Scripts/Core/Lesson";
import { V3, add, normalize, scale, sub, v3 } from "../../Assets/Scripts/Core/Vec3";

const eye = v3(0, 0, 0);
const spot = v3(0, 10, -200);
const hand = v3(12, -45, -30);
const dt = 1 / 60;

interface Catcher {
  /** Seconds before arrival at which the head drops to the hands; 0 keeps it on the ball. */
  looksAway?: number;
  hands?: "both" | "one" | "none" | "low";
}

/** The words before a throw, with the head anywhere. */
const words = (l: Lesson): string[] => {
  const v = l.update({ dt: 0, eye, forward: v3(0, 0, -1), palms: { left: null, right: null } });
  return [v.title, v.detail];
};

const lesson = (random = () => 0.5) => new Lesson({ spot, toWall: v3(0, 0, -1) }, random);

function lookAtSpot(l: Lesson, seconds = 1.6): void {
  for (let t = 0; t < seconds; t += dt) l.update({ dt, eye, forward: normalize(sub(spot, eye)), palms: { left: null, right: null } });
}

function throwOnce(l: Lesson, c: Catcher = {}): ReturnType<Lesson["update"]> {
  if (l.part === "training") lookAtSpot(l);
  expect(l.release(hand, eye)).toBe(true);
  let view = l.update({ dt: 0, eye, forward: v3(0, 0, -1), palms: { left: null, right: null } });
  for (let i = 0; i < 1000 && view.phase === "flying"; i++) {
    const ball = view.ball!;
    const away = c.looksAway && ball.leg !== "out" && ball.untilCatch < c.looksAway;
    const near = ball.untilCatch < 0.06;
    const at = (d: V3): V3 => add(ball.position, d);
    const w = c.hands ?? "both";
    const left = !near || w === "none" ? null : w === "low" ? at(v3(-8, -30, 0)) : at(v3(-8, 0, 0));
    const right = !near || w === "none" || w === "one" ? null : w === "low" ? at(v3(8, -30, 0)) : at(v3(8, 0, 0));
    view = l.update({ dt, eye, forward: away ? v3(0, -1, -0.2) : normalize(sub(ball.position, eye)), palms: { left, right } });
  }
  return view;
}

const throwAndNext = (l: Lesson, c?: Catcher) => {
  const v = throwOnce(l, c);
  l.next();
  return v;
};

const toTraining = (l: Lesson) => {
  for (let i = 0; i < TEST_THROWS; i++) throwAndNext(l, { hands: "none" });
  expect(l.part).toBe("training");
};

describe("the lesson", () => {
  it("says how to throw before the first throw, and only then", () => {
    const l = lesson();
    expect(words(l)).toEqual(["Throw 1 of 5", "Pinch the ball, then open your hand to throw."]);
    throwAndNext(l);
    expect(words(l)).toEqual(["Throw 2 of 5", "No help yet. Just throw and catch."]);
  });

  it("names the two rows of results", () => {
    expect(ROW_NAMES).toEqual(["First five", "Last five"]);
  });

  it("starts with five throws that show no spot, no ring and no advice", () => {
    const l = lesson();
    for (let i = 0; i < TEST_THROWS; i++) {
      expect(l.part).toBe("before");
      const v = throwAndNext(l, { looksAway: 0.4, hands: "none" });
      expect([v.level.spot, v.level.ring]).toEqual([0, 0]);
      expect([v.title, v.detail]).toEqual(["Missed", ""]);
    }
    expect(l.part).toBe("training");
  });

  it("holds the throw until the head has stayed on the spot for the count", () => {
    const l = lesson();
    toTraining(l);
    lookAtSpot(l, 1.2);
    expect(l.release(hand, eye)).toBe(false);
    lookAtSpot(l, 0.4);
    expect(l.release(hand, eye)).toBe(true);
  });

  it("says where the head left the ball, and how long before the catch", () => {
    const l = lesson();
    toTraining(l);
    const v = throwOnce(l, { looksAway: 0.5, hands: "none" });
    expect(v.title).toBe("You looked away here");
    expect(v.detail).toBe("0.5 s before it reached your hands");
    expect(v.trace!.stretches().map((s) => s.onBall)).toEqual([true, false]);
  });

  it("blames the hands, with a distance, when the ball was followed all the way", () => {
    const l = lesson();
    toTraining(l);
    const v = throwOnce(l, { hands: "low" });
    expect(v.title).toBe("You followed it");
    expect(v.detail).toMatch(/^Hands \d+ cm off: too low\.$/);
  });

  it("asks for the second hand when one was there", () => {
    const l = lesson();
    toTraining(l);
    expect(throwOnce(l, { hands: "one" }).title).toBe("One hand on it");
  });

  it("moves up a level after two followed catches in a row", () => {
    const l = lesson();
    toTraining(l);
    throwAndNext(l);
    expect(l.level).toBe(0);
    throwAndNext(l);
    expect(l.level).toBe(1);
  });

  it("does not move up for catches made without following the ball", () => {
    const l = lesson();
    toTraining(l);
    for (let i = 0; i < 4; i++) {
      const v = throwAndNext(l, { looksAway: 0.6 });
      expect(v.last!.caught).toBe(true);
      expect(v.last!.followed).toBeLessThan(FOLLOW_ENOUGH);
    }
    expect(l.level).toBe(0);
  });

  it("steps back after two misses in a row and never below the first level", () => {
    const l = lesson();
    toTraining(l);
    throwAndNext(l);
    throwAndNext(l);
    for (let i = 0; i < 2; i++) throwAndNext(l, { hands: "none" });
    expect(l.level).toBe(0);
    for (let i = 0; i < 2; i++) throwAndNext(l, { hands: "none" });
    expect(l.level).toBe(0);
  });

  it("fades every mark from level to level and ends at real speed", () => {
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i].pace).toBeGreaterThan(LEVELS[i - 1].pace);
      expect(LEVELS[i].spot).toBeLessThan(LEVELS[i - 1].spot);
      expect(LEVELS[i].ring).toBeLessThan(LEVELS[i - 1].ring);
    }
    expect(LEVELS[LEVELS.length - 1]).toMatchObject({ pace: 1, ring: 0 });
  });

  it("goes from training to a real ball, then five throws, then the two counts", () => {
    const l = lesson();
    toTraining(l);
    for (let i = 0; i < LEVELS.length * 2; i++) throwAndNext(l);
    expect(l.part).toBe("real");
    expect(l.release(hand, eye)).toBe(false);
    lookAtSpot(l);
    const real = l.update({ dt, eye, forward: normalize(sub(spot, eye)), palms: { left: null, right: null } });
    expect(real.level).toMatchObject({ spot: 24, ring: 0 });
    expect(real.spotFill).toBe(1);
    l.realBall(true);
    l.realBall(false);
    expect(l.tally("real")).toMatchObject({ throws: 2, caught: 1 });
    const count = l.update({ dt, eye, forward: v3(0, 0, -1), palms: { left: null, right: null } });
    expect(count.title).toBe("Real ball: caught 1 of 2");
    expect(count.spotFill).toBeLessThan(0.1);
    l.finish();
    for (let i = 0; i < TEST_THROWS; i++) throwAndNext(l, { hands: i === 0 ? "none" : "both" });
    expect(l.part).toBe("results");
    const v = l.update({ dt, eye, forward: v3(0, 0, -1), palms: { left: null, right: null } });
    expect(v.title).toBe("Caught 0 of 5, then 4 of 5");
  });

  it("brings the ball back to a different side each time, within reach", () => {
    const at = (r: number) => {
      const l = lesson(() => r);
      l.release(hand, eye);
      let v = l.update({ dt: 0, eye, forward: v3(0, 0, -1), palms: { left: null, right: null } });
      while (v.ball!.untilCatch > dt) v = l.update({ dt, eye, forward: v3(0, 0, -1), palms: { left: null, right: null } });
      return v.ball!.position.x;
    };
    expect(at(1) - at(0)).toBeGreaterThan(1.6 * SIDE_SPREAD);
    expect(Math.abs(at(0))).toBeLessThan(SIDE_SPREAD + 3);
  });

  it("ignores Next while the ball is in the air", () => {
    const l = lesson();
    l.release(scale(hand, 1), eye);
    l.next();
    expect(l.phase).toBe("flying");
  });

  it("never brings the ball straight back at the face, where its path cannot be read", () => {
    const side = (r: number): number => {
      const l = lesson(() => r);
      l.release(hand, eye);
      const seen: number[] = [];
      for (let i = 0; i < 1000 && l.phase === "flying"; i++) {
        const v = l.update({ dt, eye, forward: v3(0, 0, -1), palms: { left: null, right: null } });
        if (v.ball && v.ball.leg === "back") seen.push(v.ball.position.x);
      }
      return seen[seen.length - 1];
    };
    for (const r of [0, 0.3, 0.49, 0.5, 0.51, 0.7, 1]) {
      expect(Math.abs(side(r))).toBeGreaterThan(SIDE_LEAST - 1);
      expect(Math.abs(side(r))).toBeLessThan(SIDE_SPREAD + 1);
    }
    expect(side(0.49)).toBeLessThan(0);
    expect(side(0.5)).toBeGreaterThan(0);
  });
});
