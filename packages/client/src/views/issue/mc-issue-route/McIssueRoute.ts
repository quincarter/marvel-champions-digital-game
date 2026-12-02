import { campaignIssueVisits } from "../../../scenes/campaign/issue.js";
import { startIssueScreen } from "../../../scenes/campaign/issue/screen.js";
import type { CampaignIssueData } from "../../../scenes/campaign/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Issue route
 * The campaign's Issue detail as a routed page: `mc-issue-page` on paper, run by `issue/screen.ts` over the shared
 * campaign route (`McCampaignRoute`). `scenes/campaign/issue.ts` is only the scene identity.
 *
 * @element mc-issue-route
 */
export class McIssueRoute extends McCampaignRoute<"mc-issue-page", CampaignIssueData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-issue-page", CampaignIssueData> = {
    sceneKey: SCENES.campaignIssue,
    visits: campaignIssueVisits,
    tag: "mc-issue-page",
    background: cssOf(surface.paper.hex),
    start: startIssueScreen,
  };
}

if (!customElements.get("mc-issue-route")) customElements.define("mc-issue-route", McIssueRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-issue-route": McIssueRoute;
  }
}
