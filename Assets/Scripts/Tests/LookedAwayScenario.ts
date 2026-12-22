// Done criterion 4. Looking away before the catch leaves the path in the air, with the unwatched stretch dashed and the time stated.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { V3, distance, v3 } from "../Core/Vec3";
import { SPOT, drawnAt, play, report } from "./Player";

@component
export class LookedAwayScenario extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      const s = p.lens.scenery;
      const window = v3(260, -40, -420);
      await p.begin("training");
      await p.face();
      const f = await p.throwBall((b, v) => (v.ball && v.ball.leg !== "out" && v.ball.untilCatch < 0.5 ? window : b), v3(0, -25, 0));
      report("4", f);
      // The ball was out of view on its way back: the arrow showed, inside the view.
      expect(f.arrowSeen).toBe(true);
      expect(f.arrowInView).toBe(true);
      expect(s.arrow.visible).toBe(false);

      expect(p.title).toBe("You looked away here");
      const left = p.view.last?.lookedAway?.untilCatch ?? -1;
      expect(p.detail).toBe(left.toFixed(1) + " s before it reached your hands");
      expect(Math.abs(left - 0.5) < 0.08).toBe(true);
      expect(s.watched.visible).toBe(true);
      expect(s.unwatched.visible).toBe(true);
      expect(s.marker.visible).toBe(true);
      expect(distance(drawnAt(s.marker), p.view.last?.lookedAway?.position as V3) < 0.1).toBe(true);
      expect(p.wordsInView()).toBe(true);
      // Looking away leaves ghosts that were not watched, after ones that were.
      const watched = s.ghosts.filter((g) => g.visible).map((g) => g.watched);
      expect(watched.length >= 7 && watched.length <= 9).toBe(true);
      expect(watched[0]).toBe(true);
      expect(watched[watched.length - 1]).toBe(false);

      // It stays until the next pinch, and the words stay inside the view wherever the head goes.
      for (const at of [drawnAt(s.marker), SPOT, v3(-80, -60, -450)]) {
        p.lookAt(at);
        await p.wait(0.35);
        expect(s.unwatched.visible).toBe(true);
        expect(p.wordsInView()).toBe(true);
        expect(p.overWords()).toBe("");
      }
      p.lookAt(SPOT);
      await p.pinch();
      expect(p.title).toBe("Look at the spot");
      expect(s.watched.visible || s.unwatched.visible || s.marker.visible || s.ghosts.some((g) => g.visible)).toBe(false);
    });
  }
}
