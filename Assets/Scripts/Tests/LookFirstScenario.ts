// Done criterion 2. In training the ball cannot be thrown until the head has faced the spot for 1.5 s.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { nextFrame } from "Leaf.lspkg/Utils/common/Utils";
import { add, v3 } from "../Core/Vec3";
import { SPOT, follow, play } from "./Player";

@component
export class LookFirstScenario extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      const s = p.lens.scenery;
      const away = add(SPOT, v3(60, 0, 0));
      await p.begin("training");
      p.lookAt(away);
      await p.wait(0.6);
      expect(p.view.spotFill).toBe(0);
      expect(s.spotFill.visible).toBe(false);
      await p.pinch();
      expect(p.view.phase).toBe("aim");
      expect(p.title).toBe("Look at the spot");

      p.lookAt(SPOT);
      await p.until("the spot to be half full", () => p.view.spotFill > 0.45);
      expect(s.spotFill.visible).toBe(true);
      await p.pinch();
      expect(p.view.phase).toBe("aim");

      // Emptied, then timed from the start.
      p.lookAt(away);
      await p.until("the spot to empty", () => p.view.spotFill === 0);
      p.lookAt(SPOT);
      let faced = 0;
      while (!p.view.canThrow && faced < 4) {
        await nextFrame();
        faced += getDeltaTime();
      }
      print("[Test] 2: faced the spot for " + faced.toFixed(2) + " s");
      expect(faced).toBeGreaterThan(1.4);
      expect(faced < 1.7).toBe(true);
      expect(p.title).toBe("Throw");
      expect(p.wordsInView()).toBe(true);
      expect(s.spot.visible).toBe(true);
      const f = await p.throwBall(follow);
      expect(f.spotSeen).toBe(false);
    });
  }
}
