// Done criterion 1. The first five throws show no spot and no ring, and the card counts them.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { v3 } from "../Core/Vec3";
import { SPOT, follow, play } from "./Player";

@component
export class BeforeScenario extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      const s = p.lens.scenery;
      await p.begin("before", 2.5);
      for (let n = 1; n <= 5; n++) {
        expect(p.title).toBe("Throw " + n + " of 5");
        expect(p.wordsInView()).toBe(true);
        expect(s.ball.visible).toBe(true);
        expect(s.spot.visible || s.spotFill.visible).toBe(false);
        // No waiting for a spot: the ball can go at once.
        const f = await p.throwBall(follow, n % 2 ? v3(0, 0, 0) : null);
        expect(f.spotSeen).toBe(false);
        expect(f.ringSeen || f.ringOnWayOut).toBe(false);
        expect(p.title).toBe(n % 2 ? "Caught" : "Missed");
        expect(p.detail).toBe("");
        expect(p.overWords()).toBe("");
        expect(s.watched.visible || s.unwatched.visible || s.marker.visible).toBe(false);
        p.lookAt(SPOT);
        await p.pinch();
      }
      expect(p.title).toBe("Look at the spot");
      expect(s.spot.visible).toBe(true);
    });
  }
}
