// Temporary: stops the Lens at each moment worth a picture.
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { LeafHandInteractor } from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor";
import { nextFrame } from "Leaf.lspkg/Utils/common/Utils";
import { V3, add, v3 } from "../Core/Vec3";
import { CATCH, Player, SPOT, drawnAt, follow, play } from "./Player";

@component
export class StageShots extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      const lens = p.lens;
      // `settle` lets the small motions end before the clock stops; 0 catches the Lens as it is.
      const shot = async (name: string, at?: V3, settle = 0.3): Promise<void> => {
        if (at) p.lookAt(at);
        await p.wait(settle);
        const speed = lens.clockSpeed;
        lens.clockSpeed = 0;
        for (let i = 0; i < global.scene.getRootObjectsCount(); i++) {
          const o = global.scene.getRootObject(i);
          if (o.name === "LeafDebugUICamera") o.enabled = false;
        }
        await p.wait(0.3);
        const h = (LeafHandInteractor.get("left") as any).handWrapper.handVisuals;
        print("[Test] hand " + name + " tracked " + p.hands.palm("left") + " available " + h._isHandAvailable + " visible " + h._isVisible + " mesh " + (h._handMeshFull ? h._handMeshFull.sceneObject.enabled + " " + h._handMeshFull.enabled + " " + h._handMeshFull.getSceneObject().getTransform().getWorldPosition() : "none"));
        print("[Shot] " + name + " " + lens.headYaw.toFixed(2) + " " + lens.headPitch.toFixed(2) + " in=" + p.wordsInView() + (p.overWords() ? ",behind-" + p.overWords().replace(" ", "-") : ""));
        await p.wait(0.9);
        lens.clockSpeed = speed;
      };
      await p.begin("before");
      lens.restart();
      p.rest();
      p.lookAt(v3(0, 0, -500));
      await shot("ready");
      await p.begin("training", 2.5);
      p.rest();
      await p.until("half", () => p.view.spotFill >= 0.5);
      await shot("spot_half", undefined, 0);
      await p.face();
      // The ball coming back with its ring, then both hands on it.
      let taken = false;
      const flying = p.throwBall(follow, v3(0, 0, 0));
      while (!taken) {
        await nextFrame();
        const b = p.view.ball;
        if (p.view.phase === "flying" && b && b.leg === "back" && b.untilCatch < 0.75) {
          taken = true;
          await shot("ball_back", undefined, 0);
        }
      }
      await flying;
      await shot("both_hands", drawnAt(lens.scenery.ball));
      p.lookAt(SPOT);
      await p.pinch();
      await p.face();
      await p.throwBall((b, v) => (v.ball && v.ball.leg !== "out" && v.ball.untilCatch < 0.42 ? v3(200, -40, -420) : b), v3(12, -14, 0));
      p.rest();
      await shot("miss_path", add(drawnAt(lens.scenery.marker), v3(0, 4, 0)));
      p.lookAt(SPOT);
      await p.pinch();
      await p.face();
      await p.throwBall(follow, null);
      p.rest();
      await shot("miss_followed", v3(CATCH.x, -30, -400));
      const lesson = lens.lesson as NonNullable<typeof lens.lesson>;
      lesson.level = 4;
      p.lookAt(SPOT);
      await p.pinch();
      p.rest();
      await p.until("fill", () => p.view.spotFill > 0.3);
      await shot("real", undefined, 0);
      lesson.throws.length = 0;
      const t = (part: "before" | "after", caught: boolean, followed: number): void => {
        lesson.throws.push({ part, level: -1, caught, hold: "none", followed, lookedAway: null, handGap: null });
      };
      for (const c of [false, true, false, false, true]) t("before", c, 0.38);
      for (const c of [true, true, false, true, true]) t("after", c, 0.92);
      lesson.part = "results";
      await nextFrame();
      await shot("results", SPOT, 0.9);
    });
  }
}
