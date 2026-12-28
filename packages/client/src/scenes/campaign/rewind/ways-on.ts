/** What a lost issue leads to, for the Rewind page and the lost issue shown on the table (`scenes/campaign-lost.ts`). */
import type { CampaignService } from "../../../campaign/campaign-service.js";
import { issueNumberOf } from "../../../campaign/story.js";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { rewindViewOf, type RewindView } from "../../../view/campaign-rewind-model.js";
import { SCENES } from "../../keys.js";
import type { CampaignRewindData } from "../routes.js";

export interface WayOn {
  readonly key: string;
  readonly data: object;
}

/** The loss of `nodeId` as its log, already written, tells it. */
export function rewoundView(
  service: Pick<CampaignService, "definitionFor">,
  record: CampaignRecord,
  nodeId: string,
): RewindView {
  const definition = service.definitionFor(record);
  const nodeIds = definition.graph.nodes.map((node) => node.id);
  return rewindViewOf(record, nodeId, (id) => issueNumberOf(nodeIds, id), campaignCardsById(), definition);
}

/** The issue once more: a fresh shuffle, or the lost game's own deal with its `replaySeed`. */
export const againWay = (runId: string, replaySeed?: number | null): WayOn => ({
  key: SCENES.campaignBriefing,
  data: { runId, ...(replaySeed == null ? {} : { replaySeed }) },
});

/** The one hero's deck, then back to the Rewind; with several, the page that has every hero's deck. */
export function editDecksWay(record: CampaignRecord, returnTo: CampaignRewindData): WayOn | null {
  const [seat, ...others] = record.seats;
  if (!seat) return null;
  const { seatNumber } = seat;
  const runId = record.id;
  return others.length > 0
    ? { key: SCENES.campaignDossier, data: { runId, tab: "heroes", seatNumber } }
    : {
        key: SCENES.campaignDeckEdit,
        data: { runId, seatNumber, returnTo: { key: SCENES.campaignRewind, data: returnTo } },
      };
}
