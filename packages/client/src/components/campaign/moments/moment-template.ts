/** A campaign's signature moment as its element, by `kind` (#1682); nothing for a campaign with none. */
import { html, nothing } from "lit";
import "./mc-moment-board/mc-moment-board.js";
import "./mc-moment-front-page/mc-moment-front-page.js";
import "./mc-moment-shards/mc-moment-shards.js";
import "./mc-moment-web/mc-moment-web.js";
import type { CampaignMomentModel } from "../../../view/campaign-moment/moment.types.js";

export function momentTemplate(
  moment: CampaignMomentModel | null | undefined,
  /** A moment that shares a column that must not scroll; only the front page has a smaller form. */
  options: { readonly compact?: boolean } = {},
) {
  if (!moment) return nothing;
  switch (moment.kind) {
    case "web":
      return html`<mc-moment-web .model=${moment}></mc-moment-web>`;
    case "front-page":
      return html`<mc-moment-front-page ?compact=${options.compact ?? false} .model=${moment}></mc-moment-front-page>`;
    case "board":
      return html`<mc-moment-board .model=${moment}></mc-moment-board>`;
    case "shards":
      return html`<mc-moment-shards .model=${moment}></mc-moment-shards>`;
  }
}
