// Done criterion 3. The ball touches the spot, comes back in an arc, and two hands on it make a catch.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { add, distance, v3 } from "../Core/Vec3";
import { CATCH, SPOT, drawnAt, follow, play, report } from "./Player";

@component
export class TwoHandCatchScenario extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      const s = p.lens.scenery;
      await p.begin("training");
      expect(Math.round(s.spotWidth)).toBe(24);
      await p.face();
      const f = await p.throwBall(follow);
      report("3", f);
      // One frame of flight is up to 5 cm.
      expect(f.nearestToSpot < 6).toBe(true);
      // An arc: it rises above both ends, the wall and the hands.
      expect(f.peak).toBeGreaterThan(SPOT.y + 3);
      expect(f.ringSeen).toBe(true);
      expect(f.ringOnWayOut).toBe(false);
      expect(Math.abs(f.ringRatio - 2) < 0.01).toBe(true);
      expect(p.view.last?.hold).toBe("both");
      expect(p.title).toBe("Caught");
      expect(p.detail).toBe("You followed it all the way in.");
      expect(p.wordsInView()).toBe(true);
      const ball = drawnAt(s.ball);
      expect(distance(ball, CATCH) < 15).toBe(true);
      await p.wait(0.3);
      expect(distance(ball, drawnAt(s.ball)) < 0.01).toBe(true);
      expect(s.watched.visible).toBe(true);
      expect(s.unwatched.visible).toBe(false);

      // One hand is not a catch: the left one stays down.
      p.lookAt(SPOT);
      await p.pinch();
      await p.face();
      await p.throwBall((b) => {
        p.hands.place("left", v3(-40, -40, -350));
        p.hands.place("right", add(CATCH, v3(9, 0, 0)));
        return b;
      }, null);
      expect(p.view.last?.caught).toBe(false);
      expect(p.title).toBe("One hand on it");
    });
  }
}
