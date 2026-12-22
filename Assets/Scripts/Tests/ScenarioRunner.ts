// Runs LEAF scenarios when the preview starts and prints one line per result. Leave the list empty to run nothing.

import { DefaultScenarioManager } from "Leaf.lspkg/Scenarios/scenario/manager/DefaultLeafScenarioManager";
import { sleep } from "Leaf.lspkg/Utils/common/Utils";

@component
export class ScenarioRunner extends BaseScriptComponent {
  @input
  @hint("Scenario ids separated by commas, or 'all'")
  run: string = "";

  onAwake(): void {
    if (this.run.trim() === "") return;
    this.createEvent("OnStartEvent").bind(() => {
      this.runAll().catch((e) => print("[Runner] stopped: " + e));
    });
  }

  private async runAll(): Promise<void> {
    await sleep(1500);
    const manager = DefaultScenarioManager.getInstance();
    const known = manager.listScenarioIds();
    const ids = this.run.trim() === "all" ? known : this.run.split(",").map((s) => s.trim());
    let passed = 0;
    for (const id of ids) {
      try {
        await manager.startScenario(id);
        passed++;
        print("[Runner] PASS " + id);
      } catch (e) {
        print("[Runner] FAIL " + id + ": " + e);
      }
      await sleep(400);
    }
    print("[Runner] DONE " + passed + " of " + ids.length);
  }
}
