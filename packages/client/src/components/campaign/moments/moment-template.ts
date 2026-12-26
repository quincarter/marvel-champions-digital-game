/** A campaign's signature moment as its element, by `kind` (#1682); nothing for a campaign with none. */
import { html, nothing } from "lit";
import "./mc-moment-web/mc-moment-web.js";
import type { CampaignMomentModel } from "../../../view/campaign-moment/moment.types.js";

export function momentTemplate(moment: CampaignMomentModel | null | undefined) {
  if (!moment) return nothing;
  switch (moment.kind) {
    case "web":
      return html`<mc-moment-web .model=${moment}></mc-moment-web>`;
  }
}
