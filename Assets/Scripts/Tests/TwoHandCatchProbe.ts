// Can the preview show a two-handed catch? A ball flies the Core's arc; two LEAF hands go to it; the Core judges.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { nextFrame } from "Leaf.lspkg/Utils/common/Utils";
import { ballAt, catchTime, planFlight } from "../Core/Flight";
import { Hold, holding } from "../Core/Hands";
import { V3, v3 } from "../Core/Vec3";
import { HandDriver } from "./HandDriver";

const RADIUS = 7;

@component
export class TwoHandCatchProbe extends Scenario {
  async run(): Promise<void> {
    const cam = this.cameraPosition();
    const at = (x: number, y: number, z: number): V3 => v3(cam.x + x, cam.y + y, cam.z + z);
    const flight = planFlight(at(12, -40, -35), at(0, 10, -200), at(0, -14, -52), 0.5);
    const hands = new HandDriver();
    const apart = (gap: number, y: number): [V3, V3] => [at(-gap, y, -52), at(gap, y, -52)];

    const both = await this.fly(flight, hands, apart(26, -30), apart(RADIUS + 2, -14));
    print("[Probe] both hands on the ball: " + both.hold + ", palms " + both.palms);
    expect(both.hold).toBe("both");

    const late = await this.fly(flight, hands, apart(26, -30), apart(26, -30));
    print("[Probe] hands kept away: " + late.hold + ", palms " + late.palms);
    expect(late.hold).toBe("none");
  }

  private async fly(
    flight: ReturnType<typeof planFlight>,
    hands: HandDriver,
    rest: [V3, V3],
    meet: [V3, V3],
  ): Promise<{ hold: Hold; palms: string }> {
    await hands.cup(rest[0], rest[1]);
    const end = catchTime(flight);
    const reach = 0.45;
    for (let t = 0; t < end; ) {
      const k = Math.max(0, Math.min(1, 1 - (end - t) / reach));
      const e = k * k * (3 - 2 * k);
      const go = (a: V3, b: V3): V3 => v3(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e, a.z + (b.z - a.z) * e);
      hands.place("left", go(rest[0], meet[0]));
      hands.place("right", go(rest[1], meet[1]));
      await nextFrame();
      t += getDeltaTime();
    }
    hands.place("left", meet[0]);
    hands.place("right", meet[1]);
    await nextFrame();
    await nextFrame();
    const left = hands.palm("left");
    const right = hands.palm("right");
    const hold = holding(ballAt(flight, end).position, RADIUS, { left, right });
    return { hold, palms: String(left) + " " + String(right) };
  }

  private cameraPosition(): vec3 {
    const n = global.scene.getRootObjectsCount();
    for (let i = 0; i < n; i++) {
      const c = global.scene.getRootObject(i).getComponent("Component.Camera") as Camera;
      if (c) return c.getSceneObject().getTransform().getWorldPosition();
    }
    throw new Error("no root camera");
  }
}
