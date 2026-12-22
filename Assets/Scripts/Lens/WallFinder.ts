// The wall in front of the wearer: World Query straight ahead of the head. Floors and ceilings do not count.

import type { Wall } from "../Core/Standing";
import { V3, add, scale, v3 } from "../Core/Vec3";
import { toVec } from "./Words";

const REACH = 600;
/** A wall leans less than this from upright (sine of the angle). */
const LEAN = 0.35;

export class WallFinder {
  wall: Wall | null = null;
  private session: HitTestSession | null = null;

  look(eye: V3, forward: V3): void {
    if (!this.session) {
      const query = require("LensStudio:WorldQueryModule") as WorldQueryModule;
      const options = HitTestSessionOptions.create();
      options.filter = true;
      this.session = query.createHitTestSessionWithOptions(options);
      this.session.start();
    }
    this.session.hitTest(toVec(eye), toVec(add(eye, scale(forward, REACH))), (hit) => {
      this.wall = hit && Math.abs(hit.normal.y) < LEAN
        ? { point: v3(hit.position.x, hit.position.y, hit.position.z), normal: v3(hit.normal.x, hit.normal.y, hit.normal.z) }
        : null;
    });
  }

  stop(): void {
    this.session?.stop();
    this.session = null;
  }
}
