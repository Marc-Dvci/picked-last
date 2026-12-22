import { describe, expect, it } from "vitest";
import { ClosestApproach, PALM_REACH, holding } from "../../Assets/Scripts/Core/Hands";
import { v3 } from "../../Assets/Scripts/Core/Vec3";

const ball = v3(0, -24, -48);
const toWall = v3(0, 0, -1);

describe("hands", () => {
  it("counts a catch only when both palms reach the ball", () => {
    const l = v3(-9, -24, -48);
    const r = v3(9, -24, -48);
    expect(holding(ball, 6, { left: l, right: r })).toBe("both");
    expect(holding(ball, 6, { left: l, right: null })).toBe("one");
    expect(holding(ball, 6, { left: null, right: null })).toBe("none");
  });

  it("stops at the edge of the palm's reach", () => {
    const at = (gap: number) => holding(ball, 6, { left: v3(-6 - gap, -24, -48), right: v3(6 + gap, -24, -48) });
    expect(at(PALM_REACH - 0.01)).toBe("both");
    expect(at(PALM_REACH + 0.01)).toBe("none");
  });

  it.each([
    [v3(0, -20, 0), "low"],
    [v3(0, 20, 0), "high"],
    [v3(-20, 0, 0), "left"],
    [v3(20, 0, 0), "right"],
    [v3(0, 0, 20), "short"],
  ] as const)("says hands offset by %o were %s", (d, where) => {
    const c = new ClosestApproach();
    const p = v3(ball.x + d.x, ball.y + d.y, ball.z + d.z);
    c.add(ball, { left: p, right: p });
    expect(c.result(toWall)).toEqual({ gap: 20, where });
  });

  it("keeps the closest moment and says nothing when no hand was seen", () => {
    const c = new ClosestApproach();
    expect(c.result(toWall)).toBeNull();
    for (const y of [-60, -30, -50]) c.add(ball, { left: v3(0, y, -48), right: null });
    expect(c.result(toWall)!.gap).toBeCloseTo(6, 9);
  });
});
