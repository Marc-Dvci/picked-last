import { describe, expect, it } from "vitest";
import { ballAt, catchTime, legPosition, planFlight, wallTime } from "../../Assets/Scripts/Core/Flight";
import { distance, v3 } from "../../Assets/Scripts/Core/Vec3";

// Standing 2 m from a wall at z = -200, eyes at the origin.
const hand = v3(15, -55, -30);
const spot = v3(0, 10, -200);
const chest = v3(0, -24, -48);

describe("a throw", () => {
  it("starts in the hand, touches the spot, and ends at the catch point", () => {
    const f = planFlight(hand, spot, chest, 1);
    expect(distance(ballAt(f, 0).position, hand)).toBeLessThan(1e-6);
    expect(distance(ballAt(f, wallTime(f)).position, spot)).toBeLessThan(1e-6);
    expect(distance(ballAt(f, catchTime(f)).position, chest)).toBeLessThan(1e-6);
  });

  it("follows the same path at half pace and takes twice as long", () => {
    const full = planFlight(hand, spot, chest, 1);
    const half = planFlight(hand, spot, chest, 0.5);
    expect(catchTime(half)).toBeCloseTo(2 * catchTime(full), 9);
    for (const share of [0.1, 0.4, 0.6, 0.9]) {
      const a = ballAt(full, share * catchTime(full)).position;
      const b = ballAt(half, share * catchTime(half)).position;
      expect(distance(a, b)).toBeLessThan(1e-6);
    }
  });

  it("falls at 9.81 m/s2 at full pace", () => {
    const f = planFlight(hand, spot, chest, 1);
    const h = 0.01;
    const y = (t: number) => legPosition(f.back, t).y;
    expect((y(0.2 + h) - 2 * y(0.2) + y(0.2 - h)) / (h * h)).toBeCloseTo(-981, 3);
  });

  it("comes back in a loop that rises above the spot", () => {
    const f = planFlight(hand, spot, chest, 1);
    const top = Math.max(...Array.from({ length: 60 }, (_, i) => legPosition(f.back, (i / 59) * f.back.duration).y));
    expect(top).toBeGreaterThan(spot.y + 10);
  });

  it("counts down to the catch and says when the ball is past", () => {
    const f = planFlight(hand, spot, chest, 0.5);
    expect(ballAt(f, 0).untilCatch).toBeCloseTo(catchTime(f), 9);
    expect(ballAt(f, catchTime(f) - 0.01).leg).toBe("back");
    const late = ballAt(f, catchTime(f) + 0.2);
    expect(late.leg).toBe("past");
    expect(late.untilCatch).toBeCloseTo(-0.2, 9);
  });

  it.each([0, -1, 1.2])("refuses a pace of %s", (pace) => {
    expect(() => planFlight(hand, spot, chest, pace)).toThrow(/pace/);
  });
});
