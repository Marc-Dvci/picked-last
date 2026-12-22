import { describe, expect, it } from "vitest";
import { SPOT_ABOVE_EYE, STAND_AT, STAND_SLACK, standing } from "../../Assets/Scripts/Core/Standing";
import { v3 } from "../../Assets/Scripts/Core/Vec3";

const wall = { point: v3(80, -40, -500), normal: v3(0, 0, 1) };

describe("standing", () => {
  it("is ready 2 m from the wall and puts the spot straight ahead, 10 cm above the eyes", () => {
    const s = standing(v3(12, 5, -300), wall);
    expect(s.ready).toBe(true);
    expect(s.place.spot).toEqual(v3(12, 5 + SPOT_ABOVE_EYE, -500));
    expect(s.place.toWall.z).toBeCloseTo(-1, 9);
  });

  it.each([
    [0, "3.0 m closer"],
    [-420, "1.2 m back"],
  ])("from z = %s says %s", (z, detail) => {
    const s = standing(v3(0, 0, z), wall);
    expect([s.ready, s.detail]).toEqual([false, detail]);
  });

  it("accepts the edge of the slack and nothing past it", () => {
    expect(standing(v3(0, 0, -500 + STAND_AT + STAND_SLACK), wall).ready).toBe(true);
    expect(standing(v3(0, 0, -500 + STAND_AT + STAND_SLACK + 1), wall).ready).toBe(false);
  });

  it("works whichever way the wall's normal points", () => {
    const s = standing(v3(0, 0, -300), { point: wall.point, normal: v3(0, 0, -1) });
    expect(s.distance).toBeCloseTo(200, 9);
    expect(s.place.toWall.z).toBeCloseTo(-1, 9);
  });
});
