import { campaignSagaVisits } from "../../../scenes/campaign/saga.js";
import type { CampaignSagaData } from "../../../scenes/campaign/routes.js";
import { startSagaScreen } from "../../../scenes/campaign/saga/screen.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Saga route
 * The campaign Saga as a routed page: `mc-saga-page` on paper, run by `saga/screen.ts` over the shared campaign route
 * (`McCampaignRoute`). `scenes/campaign/saga.ts` is only the scene identity.
 *
 * @element mc-saga-route
 */
export class McSagaRoute extends McCampaignRoute<"mc-saga-page", CampaignSagaData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-saga-page", CampaignSagaData> = {
    sceneKey: SCENES.campaignSaga,
    visits: campaignSagaVisits,
    tag: "mc-saga-page",
    background: cssOf(surface.paper.hex),
    start: startSagaScreen,
  };
}

if (!customElements.get("mc-saga-route")) customElements.define("mc-saga-route", McSagaRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-saga-route": McSagaRoute;
  }
}
