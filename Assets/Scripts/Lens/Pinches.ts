// The two hands, and the mouse that stands in for one in the preview, as pinches that start and end.
// A pinch that lands on a button belongs to the button and is not reported.

import { InteractorInputType, InteractorTriggerType } from "InteractionKit.lspkg/Core/Interactor/Interactor";
import { IK } from "InteractionKit.lspkg/IK";
import type { Palms } from "../Core/Hands";
import { V3, mid, v3 } from "../Core/Vec3";
import type { Blob } from "./View";

export type Source = "left" | "right" | "mouse";

export interface Pinch {
  source: Source;
  started: boolean;
}

/** Seconds a holding hand may be lost before the ball goes back. */
const LOST = 0.5;
/** Half as thick as a finger, and as the flesh over a bone of the palm, cm. */
const FINGER = 1.1;
const PALM = 2;

const plain = (p: vec3 | null): V3 | null => (p ? v3(p.x, p.y, p.z) : null);

export class Pinches {
  private readonly down: Record<Source, boolean> = { left: false, right: false, mouse: false };
  private readonly onButton: Record<Source, boolean> = { left: false, right: false, mouse: false };
  private readonly lost: Record<Source, number> = { left: 0, right: 0, mouse: 0 };

  palms(): Palms {
    return { left: this.palm("left"), right: this.palm("right") };
  }

  /** The palm, or null for the mouse and for a hand that is not tracked. */
  palm(source: Source): V3 | null {
    return source === "mouse" ? null : plain(IK.HandInputData.getHand(source).getPalmCenter());
  }

  /** The outline of each tracked hand, as balls along the palm, the thumb and every finger: what the words keep clear of. */
  outline(): Blob[] {
    const out: Blob[] = [];
    for (const side of ["left", "right"] as const) {
      const hand = IK.HandInputData.getHand(side);
      if (!hand.isTracked()) continue;
      for (const finger of [hand.thumbFinger, hand.indexFinger, hand.middleFinger, hand.ringFinger, hand.pinkyFinger]) {
        let from = plain(hand.wrist.position) as V3;
        finger.forEach((joint, i) => {
          const to = plain(joint.position) as V3;
          const r = i < 2 ? PALM : FINGER;
          out.push({ at: mid(from, to), r }, { at: to, r });
          from = to;
        });
      }
    }
    return out;
  }

  /** True once the hand has been out of sight for a while. */
  gone(source: Source): boolean {
    return this.lost[source] > LOST;
  }

  /** Starts and ends since the last frame. */
  poll(dt: number): Pinch[] {
    const out: Pinch[] = [];
    for (const source of ["left", "right", "mouse"] as Source[]) {
      const interactor = IK.InteractionManager.getInteractorsByType(
        source === "left" ? InteractorInputType.LeftHand : source === "right" ? InteractorInputType.RightHand : InteractorInputType.Mouse,
      )[0];
      let now: boolean;
      if (source === "mouse") {
        now = !isNull(interactor) && interactor.enabled && interactor.currentTrigger !== InteractorTriggerType.None;
      } else {
        const hand = IK.HandInputData.getHand(source);
        this.lost[source] = hand.isTracked() ? 0 : this.lost[source] + dt;
        // A hand that drops out for a moment keeps its pinch: losing sight of it must not throw the ball.
        if (this.lost[source] > 0 && !this.gone(source)) continue;
        now = hand.isTracked() && hand.isPinching();
      }
      if (now === this.down[source]) continue;
      this.down[source] = now;
      if (now) this.onButton[source] = !isNull(interactor) && !isNull(interactor.currentInteractable);
      if (!this.onButton[source]) out.push({ source, started: now });
    }
    return out;
  }
}
