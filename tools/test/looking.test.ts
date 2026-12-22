import { describe, expect, it } from "vitest";
import { FollowTrace, SpotHold, offTargetDeg } from "../../Assets/Scripts/Core/Looking";
import { v3 } from "../../Assets/Scripts/Core/Vec3";

const trace = (pattern: string, dt = 0.05): FollowTrace => {
  const t = new FollowTrace();
  [...pattern].forEach((c, i) =>
    t.add({ position: v3(0, 0, i), untilCatch: (pattern.length - i) * dt, dt, onBall: c === "o" }),
  );
  return t;
};

describe("looking", () => {
  it("measures the angle between the head and a target", () => {
    expect(offTargetDeg(v3(0, 0, 0), v3(0, 0, -1), v3(0, 0, -200))).toBeCloseTo(0, 6);
    expect(offTargetDeg(v3(0, 0, 0), v3(0, 0, -1), v3(200, 0, -200))).toBeCloseTo(45, 6);
  });

  it("fills the spot after the full count and not before", () => {
    const h = new SpotHold(1.5);
    for (let i = 0; i < 14; i++) h.update(0.1, true);
    expect(h.full).toBe(false);
    h.update(0.11, true);
    expect(h.full).toBe(true);
  });

  it("drains three times faster than it fills when the head leaves", () => {
    const h = new SpotHold(1.5);
    h.update(1.2, true);
    h.update(0.2, false);
    expect(h.fill).toBeCloseTo(0.4, 9);
    h.update(5, false);
    expect(h.fill).toBe(0);
  });

  it("gives the share of the return flight that was followed", () => {
    expect(trace("oooxx").followed).toBeCloseTo(0.6, 9);
    expect(new FollowTrace().followed).toBe(0);
  });

  it("marks where the head left the ball", () => {
    expect(trace("ooooxxxx").lookedAway()!.position.z).toBe(4);
    expect(trace("oooooooo").lookedAway()).toBeNull();
  });

  it("ignores a single stray frame", () => {
    expect(trace("oooxoooo").lookedAway()).toBeNull();
  });

  it("cuts the path into watched and unwatched stretches with no gap between them", () => {
    const s = trace("ooxxo").stretches();
    expect(s.map((p) => p.onBall)).toEqual([true, false, true]);
    expect(s[1].points[0]).toEqual(s[0].points[s[0].points.length - 1]);
    expect(s[2].points[0]).toEqual(s[1].points[s[1].points.length - 1]);
  });

  it("never shows a stretch as unwatched when it was too short to count as looking away", () => {
    for (const pattern of ["oooxoooo", "ooooooox", "xooooooo"]) {
      const t = trace(pattern);
      expect(t.lookedAway()).toBeNull();
      expect(t.stretches().map((p) => p.onBall)).toEqual([true]);
      expect(t.stretches()[0].points).toHaveLength(8);
    }
  });

  it("keeps the long stretch and drops the stray frame when both are there", () => {
    expect(trace("oxoooxxx").stretches().map((p) => p.onBall)).toEqual([true, false]);
  });
});
