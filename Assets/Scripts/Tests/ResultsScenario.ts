// Done criterion 7. The last card gives both counts: caught before and after, and how much of the flight the wearer faced the ball.

import { findInteractableByName } from "Leaf.lspkg/Interactors/InteractableUtils";
import { BaseLeafInteractor } from "Leaf.lspkg/Interactors/interactor/BaseLeafInteractor";
import { DefaultLeafInteractor } from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor";
import { LeafHandInteractor } from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor";
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { nextFrame } from "Leaf.lspkg/Utils/common/Utils";
import { Button } from "UIKit.lspkg/Scripts/Components/Button/Button";
import { distance, v3 } from "../Core/Vec3";
import { inView } from "../Lens/View";
import { EYE, Player, SPOT, drawnAt, follow, play } from "./Player";

@component
export class ResultsScenario extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      const s = p.lens.scenery;
      await p.begin("before", 4);
      const aside = v3(200, 0, -400);
      // Before: two catches of five, looking away from the last three.
      for (let n = 0; n < 5; n++) {
        await p.throwBall(n < 2 ? follow : () => aside, n < 2 ? v3(0, 0, 0) : null);
        p.lookAt(SPOT);
        await p.pinch();
      }
      expect(p.view.part).toBe("training");
      // To the end of training: the way through its levels is scenario 6.
      const lesson = p.lens.lesson as NonNullable<typeof p.lens.lesson>;
      await p.face();
      await p.throwBall(follow);
      lesson.level = 4;
      p.lookAt(SPOT);
      await p.pinch();

      // A real ball: only the spot, and three buttons within reach.
      expect(p.view.part).toBe("real");
      expect(s.spot.visible).toBe(true);
      expect(s.ball.visible).toBe(false);
      expect(p.lens.buttons.object.enabled).toBe(true);
      await p.wait(0.2);
      const quick = new DefaultLeafInteractor();
      await press(p, "Caught it", quick);
      expect(p.title).toBe("Real ball: caught 1 of 1");
      await press(p, "Dropped it", quick);
      expect(p.title).toBe("Real ball: caught 1 of 2");
      await press(p, "Last five throws", LeafHandInteractor.get("right"));
      // The hand's pinch on the button did not take or throw the ball.
      expect(p.view.part).toBe("after");
      expect(p.view.phase).toBe("aim");
      expect(p.title).toBe("Throw 1 of 5");
      expect(p.lens.buttons.object.enabled).toBe(false);
      await p.hands.cup(v3(-17, -30, -352), v3(17, -30, -352), 50);

      // After: four of five, following every ball.
      for (let n = 0; n < 5; n++) {
        const f = await p.throwBall(follow, n < 4 ? v3(0, 0, 0) : null);
        expect(f.spotSeen || f.ringSeen).toBe(false);
        p.lookAt(SPOT);
        await p.pinch();
      }
      expect(p.view.part).toBe("results");
      const before = lesson.tally("before");
      const after = lesson.tally("after");
      print("[Test] 7: " + p.title + " | " + p.detail);
      expect(p.title).toBe("Caught 2 of 5, then 4 of 5");
      expect(p.detail).toBe("Facing the ball: " + Math.round(before.followed * 100) + "%, then " + Math.round(after.followed * 100) + "%");
      expect(before.followed < 0.7).toBe(true);
      expect(after.followed).toBeGreaterThan(0.9);
      expect(p.wordsInView()).toBe(true);
      expect(s.results.enabled).toBe(true);
      expect(s.tokens.map((r) => r.filter((t) => t.caught.visible).length)).toEqual([2, 4]);
      expect(s.tokens.map((r) => r.filter((t) => t.missed.visible).length)).toEqual([3, 1]);
      for (const row of s.tokens) for (const t of row) expect(inView(p.lens.head, drawnAt(t.caught))).toBe(true);
      expect(s.ball.visible || s.spot.visible).toBe(false);
    });
  }
}

/** Presses a button, after checking that it is in view and within reach. */
async function press(p: Player, name: string, finger: BaseLeafInteractor): Promise<void> {
  const button = findInteractableByName(name);
  if (!button) throw new Error("no button " + name);
  const at = button.getSceneObject().getTransform().getWorldPosition();
  const spot = v3(at.x, at.y, at.z);
  // All of it is inside the view of someone who faces the spot.
  p.lookAt(SPOT);
  await nextFrame();
  const size = (button.getSceneObject().getComponent(Button.getTypeName()) as Button).size;
  const turn = button.getSceneObject().getTransform().getWorldTransform();
  for (const [x, y] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const c = turn.multiplyPoint(new vec3((x * size.x) / 2, (y * size.y) / 2, 0));
    expect(inView(p.lens.head, v3(c.x, c.y, c.z))).toBe(true);
  }
  expect(distance(spot, EYE) < 70).toBe(true);
  await finger.trigger(button);
  await nextFrame();
  await nextFrame();
}
