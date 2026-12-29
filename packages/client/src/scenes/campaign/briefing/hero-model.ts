/**
 * The picture and title that head the Briefing (the design's art column): the first picture this box has for the issue,
 * from the closest to it to the box's own cover, so every campaign gets one.
 */
import type { PictureSource } from "@mc/ui";
import { CAMPAIGN_ART, campaignStoryArtFor } from "../../../art/campaign-art.js";
import { packFileArt } from "../../../art/pack-art.js";
import { packCampaignEntryOf } from "../../../campaign/pack-campaigns.js";
import { issueTitleIn } from "../../../campaign/campaign-text.js";
import { storyPagesOf } from "../../../campaign/story-pages/index.js";
import { issueStoryFor, storyFor, type IssueStory } from "../../../campaign/story.js";
import type { HeroModel } from "../../../components/briefing/mc-briefing-hero/mc-briefing-hero.types.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import { loadedPacks } from "../../../packs/pack-registry.js";
import { campaignCoverPicture, campaignPagePicture, villainPicture } from "../../../ui/campaign-chrome.js";
import { coverOf, sourcePicture } from "./pictures.js";

const PANEL_TOP = 0.3;

/** The picture for this issue: its story picture, its comic page, its opening panel, the box's cover, else the villain. */
function pictureOf(campaignId: string, nodeId: string, leases: PictureLeases): PictureSource | null {
  // Only what plays before the issue: a later moment's picture would tell how it ends.
  for (const page of storyPagesOf(campaignId)) {
    if (page.moment.kind !== "before" || page.moment.scenarioId !== nodeId) continue;
    for (const picture of page.pictures) {
      const art = campaignStoryArtFor(CAMPAIGN_ART, campaignId, picture.name);
      const crop = picture.focus.tall;
      const held = sourcePicture(leases, art, {
        x: (crop.x0 + crop.x1) / 2,
        y: (crop.y0 + crop.y1) / 2,
        centered: true,
      });
      if (held) return held;
    }
  }
  const story = storyFor(campaignId);
  const issue = issueStoryFor(campaignId, nodeId);
  const beat = issue?.comicBeats?.[0];
  const page = beat && story?.pages?.find((each) => each.file === beat.page);
  if (beat && page) {
    const panel = page.beats[beat.beatIndex]?.panel;
    const focus = panel
      ? {
          x: (panel.x + panel.w / 2) / page.width,
          y: (panel.y + panel.h * PANEL_TOP) / page.height,
          centered: true,
        }
      : undefined;
    const held = sourcePicture(leases, campaignPagePicture(campaignId, page.file), focus);
    if (held) return held;
  }
  const panelArt = issue?.opener.find((panel) => panel.art.kind === "artboard")?.art;
  if (panelArt?.kind === "artboard") {
    const held = sourcePicture(leases, campaignPagePicture(campaignId, panelArt.name));
    if (held) return held;
  }
  const cover = campaignCoverPicture(campaignId) ?? packCover(campaignId);
  return (
    sourcePicture(leases, cover, coverOf((cover as { focus?: { x?: number; y?: number } } | null)?.focus)) ??
    sourcePicture(leases, villainPicture(nodeId)) ??
    null
  );
}

/** A community campaign's cover is the file its pack lists. */
function packCover(campaignId: string) {
  const entry = packCampaignEntryOf(loadedPacks(), campaignId);
  const file = entry?.campaign.art?.cover;
  return entry && file !== undefined ? packFileArt(entry.pack.id, file) : null;
}

export function heroModelOf(
  campaignId: string,
  issue: IssueStory | null,
  issueNumber: number,
  leases: PictureLeases,
): HeroModel {
  return {
    picture: issue ? pictureOf(campaignId, issue.nodeId, leases) : null,
    kicker: t("briefing.hero.issue", { number: issueNumber }),
    // A choice box before the group has picked has no issue to name yet.
    title: issue ? issueTitleIn(campaignId, issue.nodeId, issue.title) : "",
  };
}
