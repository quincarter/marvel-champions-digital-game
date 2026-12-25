import { html, nothing } from "lit";
import "./mc-campaign-mark.js";
import type { CampaignMarkModel } from "./mc-campaign-mark.types.js";

/** A row's mark, or nothing. The row itself takes `data-fresh=${freshOf(mark)}` for the tint behind it. */
export const markTemplate = (mark: CampaignMarkModel | null | undefined) =>
  mark ? html`<mc-campaign-mark label=${mark.label} tone=${mark.tone}></mc-campaign-mark>` : nothing;

export const freshOf = (mark: CampaignMarkModel | null | undefined) => mark?.tone ?? nothing;
