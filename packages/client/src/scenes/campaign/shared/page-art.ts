/**
 * The box art faded across a whole campaign page (what `ui/campaign-pane.ts`'s `drawCampaignPageArt` drew in the canvas), as the picture
 * a page element shows: the box's own cover, else its final villain's, held by the visit's leases; null when the setting is off or the box
 * has no art. The element fades it (`opacity: 0.12`, `PAGE_ART_ALPHA` in `view/campaign-fade-color.ts`).
 */
import type { PictureSource } from "@mc/ui";
import { CAMPAIGN_RECORDS } from "../../../campaign/campaign-service.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { appSession } from "../../../session.js";
import { campaignCoverPicture, villainPicture } from "../../../ui/campaign-chrome.js";
import { sourcePicture } from "../briefing/pictures.js";

export function pageArtOf(leases: PictureLeases, campaignId: string): PictureSource | null {
  if (!appSession().settings.fadedCampaignArt) return null;
  const finale = CAMPAIGN_RECORDS[campaignId]?.scenarioIds.at(-1) as string | undefined;
  return sourcePicture(leases, campaignCoverPicture(campaignId) ?? (finale ? villainPicture(finale) : null), {
    x: 0.5,
    y: 0.2,
  });
}
