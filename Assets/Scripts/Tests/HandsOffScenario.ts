// Done criterion 5. Following the ball and missing it says how far off the hands were, and in which direction.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { V3, v3 } from "../Core/Vec3";
import { SPOT, follow, play } from "./Player";

@component
export class HandsOffScenario extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      await p.begin("training", 2);
      // Left down at the waist, then held out to the right.
      for (const [off, where] of [[v3(0, -90, 38), "too low"], [v3(32, 0, 0), "too far right"]] as [V3, string][]) {
        await p.face();
        await p.throwBall(follow, off);
        print("[Test] 5: " + p.title + " | " + p.detail);
        expect(p.title).toBe("You followed it");
        const gap = p.view.last?.handGap?.gap ?? -1;
        expect(p.detail).toBe("Hands " + Math.round(gap) + " cm off: " + where + ".");
        expect(gap).toBeGreaterThan(12);
        expect(gap < 45).toBe(true);
        expect(p.lens.scenery.marker.visible).toBe(false);
        expect(p.wordsInView()).toBe(true);
        expect(p.overWords()).toBe("");
        // The head never left the ball, so no ghost says it did.
        const ghosts = p.lens.scenery.ghosts.filter((g) => g.visible);
        expect(ghosts.length >= 7).toBe(true);
        expect(ghosts.some((g) => !g.watched) || p.lens.scenery.unwatched.visible).toBe(false);
        // Clear as well when the wearer looks up at the path.
        p.lookAt(v3(0, 0, -420));
        await p.wait(0.3);
        expect(p.overWords()).toBe("");
        expect(p.wordsInView()).toBe(true);
        p.lookAt(SPOT);
        await p.pinch();
      }
    });
  }
}
