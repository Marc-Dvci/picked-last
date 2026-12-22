// The three buttons for the real ball, 60 cm ahead and 12 cm below the eyes.

import { addContentToElement } from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory";
import { Button } from "UIKit.lspkg/Scripts/Components/Button/Button";
import { V3, add, distance, scale, sub, v3 } from "../Core/Vec3";
import { facing, toVec } from "./Words";

const AHEAD = 60;
const BELOW = 12;
const WIDE = 9;
const HIGH = 3;
/** The third button is flatter, so that all three stay inside the view of someone facing the spot. */
const LAST_WIDE = 12;
const LAST_HIGH = 2.2;
const GAP = 0.4;

export class RealBallButtons {
  readonly object: SceneObject;
  private from: V3 | null = null;

  constructor(parent: SceneObject, onCaught: () => void, onDropped: () => void, onFinish: () => void) {
    this.object = global.scene.createSceneObject("Real Ball Buttons");
    this.object.setParent(parent);
    const side = (WIDE + GAP) / 2;
    this.button("Caught it", -side, 0, WIDE, HIGH, 38, "Primary", onCaught);
    this.button("Dropped it", side, 0, WIDE, HIGH, 38, "Primary", onDropped);
    this.button("Last five throws", 0, -(HIGH + LAST_HIGH) / 2 - GAP, LAST_WIDE, LAST_HIGH, 32, "Secondary", onFinish);
    this.object.enabled = false;
  }

  private button(label: string, x: number, y: number, wide: number, high: number, textSize: number, style: string, onPress: () => void): void {
    const object = global.scene.createSceneObject(label);
    object.setParent(this.object);
    object.getTransform().setLocalPosition(new vec3(x, y, 0));
    const button = object.createComponent(Button.getTypeName()) as Button;
    button.setVariant({ theme: "System3", shape: "Rectangle", style });
    button.size = new vec3(wide, high, 1);
    button.initialize();
    addContentToElement(object, { text: label, textSize });
    button.onTriggerUp.add(onPress);
  }

  /** Stays put in the room, and comes along only when the wearer has walked away from it. */
  show(eye: V3, toWall: V3): void {
    this.object.enabled = true;
    if (this.from && distance(eye, this.from) < 30) return;
    this.from = eye;
    const at = add(add(eye, scale(toWall, AHEAD)), v3(0, -BELOW, 0));
    const t = this.object.getTransform();
    t.setWorldPosition(toVec(at));
    t.setWorldRotation(facing(sub(eye, at)));
  }

  hide(): void {
    this.from = null;
    if (this.object.enabled) this.object.enabled = false;
  }
}
