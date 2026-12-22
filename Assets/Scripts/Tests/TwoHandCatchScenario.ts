// Done criterion 3. The ball touches the spot, comes back in an arc, and two hands on it make a catch.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { nextFrame } from "Leaf.lspkg/Utils/common/Utils";
import { add, distance, scale, sub, v3 } from "../Core/Vec3";
import { CATCH, EYE, SPOT, drawnAt, follow, play, report } from "./Player";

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
      // The words are above the ball, and nothing is over them: no hand, no ball, no path.
      expect(p.overWords()).toBe("");
      expect(p.wordsAbove(drawnAt(s.ball))).toBe(true);
      // Seven to nine ghosts of the ball's true size, all watched, the near ones fainter than the far ones.
      const ghosts = s.ghosts.filter((g) => g.visible);
      expect(ghosts.length >= 7 && ghosts.length <= 9).toBe(true);
      expect(ghosts.every((g) => g.watched)).toBe(true);
      for (const g of ghosts) {
        expect(Math.abs(g.transform.getWorldScale().x - 7) < 0.01).toBe(true);
        expect(distance(g.at, drawnAt(s.ball)) > 14).toBe(true);
        expect(g.opacity < 0.9).toBe(distance(g.at, EYE) < 85);
      }
      const ball = drawnAt(s.ball);
      expect(distance(ball, CATCH) < 15).toBe(true);
      await p.wait(0.3);
      expect(distance(ball, drawnAt(s.ball)) < 0.01).toBe(true);
      expect(s.watched.visible).toBe(true);
      expect(s.unwatched.visible).toBe(false);
      // A hand that comes over the words sends them somewhere clear.
      const c = p.lens.words.corners();
      const middle = scale(add(c[0], c[3]), 0.5);
      p.hands.place("right", add(EYE, scale(sub(middle, EYE), 0.8)));
      const over: string[] = [];
      for (let t = 0; t < 0.5; t += getDeltaTime()) {
        await nextFrame();
        over.push(p.overWords());
      }
      print("[Test] 3: over the words " + JSON.stringify(over));
      expect(over.includes("right hand")).toBe(true);
      expect(p.overWords()).toBe("");
      expect(p.wordsInView()).toBe(true);

      // The ball may come back up to 16 cm to either side: the words find a clear place each time.
      p.lens.clockSpeed = 2.5;
      for (const [chance, side] of [[0, -16], [1, 16]]) {
        p.lens.randomValue = chance;
        p.lookAt(SPOT);
        await p.pinch();
        await p.face();
        await p.throwBall(follow, v3(side - CATCH.x, 0, 0));
        expect(p.title).toBe("Caught");
        expect(p.overWords()).toBe("");
        expect(p.wordsAbove(drawnAt(s.ball))).toBe(true);
        expect(p.wordsInView()).toBe(true);
      }
      p.lens.clockSpeed = 1;
      p.lens.randomValue = 0.5;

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
