import { scenariosIndex } from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator";
import { ScenarioMetadata } from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata";
import { BeforeScenario } from "./BeforeScenario";
import { LookFirstScenario } from "./LookFirstScenario";
import { TwoHandCatchScenario } from "./TwoHandCatchScenario";
import { LookedAwayScenario } from "./LookedAwayScenario";
import { HandsOffScenario } from "./HandsOffScenario";
import { MarksFadeScenario } from "./MarksFadeScenario";
import { ResultsScenario } from "./ResultsScenario";
import { StageShots } from "./StageShots";
import { TwoHandCatchProbe } from "./TwoHandCatchProbe";

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    { id: "0-two-hand-catch-probe", typename: TwoHandCatchProbe.getTypeName() },
    { id: "1-before", typename: BeforeScenario.getTypeName() },
    { id: "2-look-first", typename: LookFirstScenario.getTypeName() },
    { id: "3-two-hand-catch", typename: TwoHandCatchScenario.getTypeName() },
    { id: "4-looked-away", typename: LookedAwayScenario.getTypeName() },
    { id: "5-hands-off", typename: HandsOffScenario.getTypeName() },
    { id: "6-marks-fade", typename: MarksFadeScenario.getTypeName() },
    { id: "7-results", typename: ResultsScenario.getTypeName() },
    { id: "shots", typename: StageShots.getTypeName() },
  ];
}
