import "./transitions-BhnwY3dE.js";
import { yt as hasBalancedPrompt } from "./session-DZB5jeGQ.js";
import { t as balancedModInstalled } from "./game-packs-BubFS9oL.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/campaign/start-route.ts
/** The screen a new run of `campaignId` starts on, and what it is given: for a screen that hands over through its own host. */
function campaignStartTarget(campaignId, expertCampaign = false) {
	return {
		key: hasBalancedPrompt(campaignId, balancedModInstalled()) ? SCENES.campaignBalanced : SCENES.campaignRoster,
		data: {
			campaignId,
			...expertCampaign ? { expertCampaign: true } : {}
		}
	};
}
export { campaignStartTarget as t };
