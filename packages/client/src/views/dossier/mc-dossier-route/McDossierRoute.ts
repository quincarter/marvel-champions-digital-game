import { campaignDossierVisits } from "../../../scenes/campaign/dossier.js";
import { startDossierScreen } from "../../../scenes/campaign/dossier/screen.js";
import type { CampaignDossierData } from "../../../scenes/campaign/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Dossier route
 * The campaign's Dossier as a routed page: `mc-dossier-page` on paper, run by `dossier/screen.ts` over the shared
 * campaign route (`McCampaignRoute`). `scenes/campaign/dossier.ts` is only the scene identity.
 *
 * @element mc-dossier-route
 */
export class McDossierRoute extends McCampaignRoute<"mc-dossier-page", CampaignDossierData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-dossier-page", CampaignDossierData> = {
    sceneKey: SCENES.campaignDossier,
    visits: campaignDossierVisits,
    tag: "mc-dossier-page",
    background: cssOf(surface.paper.hex),
    start: startDossierScreen,
  };
}

if (!customElements.get("mc-dossier-route")) customElements.define("mc-dossier-route", McDossierRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-route": McDossierRoute;
  }
}
