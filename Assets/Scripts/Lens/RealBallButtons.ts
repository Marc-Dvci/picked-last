// The three buttons for the real ball, 60 cm ahead and 12 cm below the eyes.

import { addContentToElement } from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory";
import { ElementContent } from "UIKit.lspkg/Scripts/Components/Content/ElementContent";
import { Button } from "UIKit.lspkg/Scripts/Components/Button/Button";
import { RoundedRectangleVisual } from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangleVisual";
import { V3, add, distance, scale, sub, v3 } from "../Core/Vec3";
import { hex } from "./Drawn";
import { facing, toVec } from "./Words";

const AHEAD = 60;
const BELOW = 12;
const WIDE = 9;
const HIGH = 3;
/** The third button is flatter, so that all three stay inside the view of someone facing the spot. */
const LAST_WIDE = 12;
const LAST_HIGH = 2.2;
const GAP = 0.4;

/** Fill at rest, pointed at and pressed. */
type Fill = [string, string, string];
/** Court yellow and chalk: full, bright colours, the only ones that stand out from a wall on a display that adds light. */
const YELLOW: Fill = ["#FFD23F", "#FFE48A", "#FFF3C9"];
const CHALK: Fill = ["#E9E5DA", "#F8F5EC", "#FFFFFF"];
/** Letters on a bright fill: black is where the display gives no light. */
const INK = hex("#000000");

export class RealBallButtons {
  readonly object: SceneObject;
  private from: V3 | null = null;
  /** The labels on a bright fill; their letters exist only once the button has been laid out. */
  private readonly bold: ElementContent[] = [];

  constructor(parent: SceneObject, onCaught: () => void, onDropped: () => void, onFinish: () => void) {
    this.object = global.scene.createSceneObject("Real Ball Buttons");
    this.object.setParent(parent);
    const side = (WIDE + GAP) / 2;
    this.button("Caught it", -side, 0, WIDE, HIGH, 46, YELLOW, onCaught);
    this.button("Dropped it", side, 0, WIDE, HIGH, 46, CHALK, onDropped);
    this.button("Last five throws", 0, -(HIGH + LAST_HIGH) / 2 - GAP, LAST_WIDE, LAST_HIGH, 36, null, onFinish);
    this.object.enabled = false;
  }

  private button(label: string, x: number, y: number, wide: number, high: number, textSize: number, fill: Fill | null, onPress: () => void): void {
    const object = global.scene.createSceneObject(label);
    object.setParent(this.object);
    object.getTransform().setLocalPosition(new vec3(x, y, 0));
    const button = object.createComponent(Button.getTypeName()) as Button;
    button.setVariant({ theme: "System3", shape: "Rectangle", style: fill ? "Primary" : "Secondary" });
    button.size = new vec3(wide, high, 1);
    button.initialize();
    const content = addContentToElement(object, { text: label, textSize });
    if (fill) {
      const v = button.visual as RoundedRectangleVisual;
      v.defaultBaseType = v.hoveredBaseType = v.triggeredBaseType = "Color";
      [v.baseDefaultColor, v.baseHoveredColor, v.baseTriggeredColor] = fill.map((c) => hex(c));
      v.defaultHasBorder = v.hoveredHasBorder = v.triggeredHasBorder = false;
      content.useTextColorOverride = true;
      content.textColorOverride = INK;
      this.bold.push(content);
    }
    button.onTriggerUp.add(onPress);
  }

  /** Stays put in the room, and comes along only when the wearer has walked away from it. */
  show(eye: V3, toWall: V3): void {
    this.object.enabled = true;
    for (const c of this.bold) if (c.textComponent && c.textComponent.weight !== 700) c.textComponent.weight = 700;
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
