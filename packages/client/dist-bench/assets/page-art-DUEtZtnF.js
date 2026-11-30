import { lt as CAMPAIGN_RECORDS, t as appSession } from "./session-DZB5jeGQ.js";
import { f as villainPicture, i as campaignCoverPicture } from "./campaign-chrome-CWcGWpa0.js";
import { i as sourcePicture } from "./pictures-Bft3GQmN.js";
// src/scenes/campaign/shared/page-art.ts
function pageArtOf(leases, campaignId) {
	if (!appSession().settings.fadedCampaignArt) return null;
	const finale = CAMPAIGN_RECORDS[campaignId]?.scenarioIds.at(-1);
	return sourcePicture(leases, campaignCoverPicture(campaignId) ?? (finale ? villainPicture(finale) : null), {
		x: .5,
		y: .2
	});
}
export { pageArtOf as t };
