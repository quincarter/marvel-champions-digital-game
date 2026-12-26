/** The Briefing's campaign moment as its element, by `kind` (#1682); nothing for a campaign with none. */
import { html, nothing } from "lit";
import "./mc-moment-photograph/mc-moment-photograph.js";
import "./mc-moment-wanted/mc-moment-wanted.js";
import type { BriefingMomentModel } from "../../../view/campaign-moment/briefing-moment.types.js";

export function briefingMomentTemplate(moment: BriefingMomentModel | null | undefined) {
  if (!moment) return nothing;
  switch (moment.kind) {
    case "wanted":
      return html`<mc-moment-wanted .model=${moment}></mc-moment-wanted>`;
    case "photograph":
      return html`<mc-moment-photograph .model=${moment}></mc-moment-photograph>`;
  }
}
