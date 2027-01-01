/**
 * What the Briefing's Mission guide opens on (#1678), and what its own "What's different in this mission" reads (#1681):
 * one answer, so the two never say different things about the same issue.
 */
import { runPacksOf } from "../../../campaign/run-packs.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { currentNodeIdOf, issueVillainOf } from "../../../view/campaign-issue-pick.js";
import { balancedTogglesIn } from "../../../view/mission-guide.js";
import { issueScenarioIdOf } from "../../../campaign/pack-campaigns.js";
import type { MissionGuideData } from "../../mission-guide/page-model.js";
import type { BriefingState } from "./context.js";

/** The issue on the Briefing; null before one is picked, or where its scenario is not fixed. */
export function issueGuideDataOf(
  definition: BriefingState["definition"],
  record: CampaignRecord,
): (MissionGuideData & { readonly nodeId: string }) | null {
  const nodeId = currentNodeIdOf(record);
  const scenarioId = issueScenarioIdOf(definition, nodeId);
  if (nodeId === null || scenarioId === null) return null;
  const villain = issueVillainOf(record, nodeId);
  // The run's own packs: the guide reads what this run plays, whatever is installed now.
  const packs = runPacksOf(record);
  return {
    scenarioId,
    campaignId: record.campaignId as string,
    nodeId,
    modes: { ...record.modes, ...record.issueModes },
    log: record.shared,
    players: record.seats.length,
    toggles: balancedTogglesIn(record),
    instructions: (record.attempt?.input.instructions ?? []).map((each) => each.instructionId),
    ...(villain ? { villain } : {}),
    ...(packs ? { packs } : {}),
  };
}
