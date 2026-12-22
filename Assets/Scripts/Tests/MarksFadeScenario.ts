// Done criterion 6. Two followed catches in a row shrink the spot, thin the ring and speed up the ball.

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { Flown, SPOT, follow, play, report } from "./Player";

@component
export class MarksFadeScenario extends Scenario {
  async run(): Promise<void> {
    await play(async (p) => {
      const s = p.lens.scenery;
      await p.begin("training", 2);
      const flown: Flown[] = [];
      const spots: number[] = [];
      for (let n = 0; n < 3; n++) {
        await p.face();
        spots.push(s.spotWidth);
        flown.push(await p.throwBall(follow));
        report("6", flown[n]);
        expect(p.title).toBe("Caught");
        p.lookAt(SPOT);
        await p.pinch();
      }
      expect(spots[1]).toBe(spots[0]);
      expect(spots[2] < spots[0]).toBe(true);
      expect(Math.abs(flown[1].ringOpacity - flown[0].ringOpacity) < 0.01).toBe(true);
      expect(flown[2].ringOpacity < flown[0].ringOpacity - 0.2).toBe(true);
      expect(flown[2].backTime < flown[0].backTime * 0.85).toBe(true);
    });
  }
}
