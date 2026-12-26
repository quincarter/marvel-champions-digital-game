/**
 * Where the campaign flow detours for a story page (#1682). Nothing is due once read, without a picture on disk, or in
 * a run bound to an online room: a page only the host sees would keep the room waiting.
 */
import { resolveArtUrl } from "../../art/art-url.js";
import { CAMPAIGN_ART, campaignStoryArtFor } from "../../art/campaign-art.js";
import { currentNodeIdOf } from "../../view/campaign-issue-pick.js";
import { roomBoundRunId } from "../../campaign/room-binding.js";
import { storyPagesOf } from "../../campaign/story-pages/index.js";
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { storyPagesSeen } from "../../platform/story-pages-seen.js";
import { storyHolderOf, storyPagesAt, storyPicturesOf, type StoryStop } from "../../view/story-page-model.js";
import { SCENES } from "../keys.js";
import type { CampaignMarketData, CampaignReturn, CampaignStoryData } from "./routes.js";

export interface StoryTarget {
  readonly key: typeof SCENES.campaignStory;
  readonly data: CampaignStoryData;
}

/** The story screen to show at this stop before going on to `returnTo`, or null. */
export function storyTargetOf(record: CampaignRecord, stop: StoryStop, returnTo: CampaignReturn): StoryTarget | null {
  if (roomBoundRunId() === record.id) return null;
  // Browser specs that are about something else switch the pages off (`installWave6Helpers`).
  if (__MC_TEST_HOOKS__ && (globalThis as { __mcNoStoryPages?: boolean }).__mcNoStoryPages) return null;
  const campaignId = record.campaignId as string;
  const seen = storyPagesSeen(record.id as string);
  // A picture not downloaded yet (#1486) is not there to show.
  const has = (name: string): boolean => {
    const art = campaignStoryArtFor(CAMPAIGN_ART, campaignId, name);
    return art !== null && resolveArtUrl(art.url) !== null;
  };
  const due = storyPagesAt(storyPagesOf(campaignId), stop, record).filter(
    (page) => !seen.has(page.id) && storyPicturesOf(page, record.id as string, has).length > 0,
  );
  if (due.length === 0) return null;
  const holderId = due.map((page) => storyHolderOf(page, record)).find((id) => id !== null);
  return {
    key: SCENES.campaignStory,
    data: {
      campaignId,
      pageIds: due.map((page) => page.id),
      seed: record.id as string,
      heroIds: record.seats.map((seat) => seat.identityCardId as string),
      ...(holderId ? { holderId } : {}),
      returnTo,
    },
  };
}

/** The way to the Market, through the page that introduces it. */
export function marketTargetOf(
  record: CampaignRecord | null,
  data: CampaignMarketData,
): { readonly key: typeof SCENES.campaignMarket | typeof SCENES.campaignStory; readonly data: object } {
  const market = { key: SCENES.campaignMarket, data } as const;
  const nodeId = record ? currentNodeIdOf(record) : null;
  return (record && nodeId ? storyTargetOf(record, { kind: "market", nodeId }, market) : null) ?? market;
}

/** A finished game's way to the Aftermath, through the page that follows a scenario won. */
export function aftermathTargetOf(
  record: CampaignRecord,
  nodeId: string,
  result: string | undefined,
): { readonly key: typeof SCENES.campaignAftermath | typeof SCENES.campaignStory; readonly data: object } {
  const aftermath = { key: SCENES.campaignAftermath, data: { runId: record.id } } as const;
  if (result !== "win") return aftermath;
  return storyTargetOf(record, { kind: "won", nodeId }, aftermath) ?? aftermath;
}
