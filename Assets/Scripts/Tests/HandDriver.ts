// Drives LEAF's two simulated hands so the palms, not the wrists, end up where a scenario wants them.
// The Lens reads these hands through InteractionKit, exactly as it reads a wearer's tracked hands.

import { LeafHandInteractor } from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor";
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
    await Promise.all([left.makeGesture("relaxed", undefined, ms), right.makeGesture("relaxed", undefined, ms)]);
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

  /** Puts a palm at a point this frame. */
  place(side: Side, at: V3): void {
    LeafHandInteractor.get(side).hand.setPosition(toVec(at).sub(this.offset[side]), 0);
  }
}
