// Drives LEAF's two simulated hands so the palms, not the wrists, end up where a scenario wants them.
// The Lens reads these hands through InteractionKit, exactly as it reads a wearer's tracked hands.

import { LeafHandInteractor } from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor";
import { VERTICAL_HAND_ROTATION } from "Leaf.lspkg/Interactors/interactor/handInput/Gestures";
import { nextFrame } from "Leaf.lspkg/Utils/common/Utils";
import { IK } from "InteractionKit.lspkg/IK";
import { V3 } from "../Core/Vec3";

type Side = "left" | "right";

const toVec = (p: V3): vec3 => new vec3(p.x, p.y, p.z);

export class HandDriver {
  private readonly offset: Record<Side, vec3> = { left: vec3.zero(), right: vec3.zero() };

  palm(side: Side): vec3 | null {
    return IK.HandInputData.getHand(side).getPalmCenter();
  }

  /** Opens both hands with the palms facing each other and measures how far each palm sits from its wrist. */
  async cup(leftAt: V3, rightAt: V3, ms = 250): Promise<void> {
    const left = LeafHandInteractor.get("left").hand;
    const right = LeafHandInteractor.get("right").hand;
    // LEAF loses a hand that leaves the preview camera, which a scenario cannot move. The hands here stay tracked.
    for (const hand of [left, right]) hand.inFOV = () => true;
    // LEAF turns a new hand upright over half a second; the palm must be measured after that, so finish the turn now.
    await Promise.all([
      left.setRotation(VERTICAL_HAND_ROTATION.left, ms),
      right.setRotation(VERTICAL_HAND_ROTATION.right, ms),
      left.makeGesture("relaxed", undefined, ms),
      right.makeGesture("relaxed", undefined, ms),
    ]);
    this.alwaysDraw();
    for (const side of ["left", "right"] as Side[]) {
      const at = toVec(side === "left" ? leftAt : rightAt);
      const hand = LeafHandInteractor.get(side).hand;
      await hand.setPosition(at, 0);
      await nextFrame();
      await nextFrame();
      const palm = this.palm(side);
      if (!palm) throw new Error("the " + side + " hand is not tracked");
      this.offset[side] = palm.sub(at);
    }
  }

  /**
   * InteractionKit skips a hand whose box is out of view, and works that box out for a hand lying flat. LEAF turns its
   * hands upright, so the box lands beside the hand and the hand vanishes in view. Widen the test for these two only.
   */
  private alwaysDraw(): void {
    for (const side of ["left", "right"] as Side[]) {
      const visuals = (LeafHandInteractor.get(side) as any).handWrapper?.handVisuals;
      const material: Material | undefined = visuals?.handMeshFull?.mainMaterial;
      if (!material) continue;
      for (let i = 0; i < material.getPassCount(); i++) {
        const pass = material.getPass(i);
        pass.frustumCullMode = FrustumCullMode.Extend;
        pass.frustumCullPad = 100;
      }
    }
  }

  /** Puts a palm at a point this frame. */
  place(side: Side, at: V3): void {
    LeafHandInteractor.get(side).hand.setPosition(toVec(at).sub(this.offset[side]), 0);
  }
}
