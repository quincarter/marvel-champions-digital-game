import { html, LitElement, type PropertyDeclarations } from "lit";
import { McCampaignMarkStyles } from "./mc-campaign-mark.styles.js";
import type { CampaignMarkTone } from "./mc-campaign-mark.types.js";

/**
 * # Campaign mark
 * A small word in a coloured box beside a row of the campaign log: "NEW", "HELPS YOU", "AGAINST YOU". The word says it; the
 * colour (green, red or yellow) only makes it quick to find.
 *
 * @element mc-campaign-mark
 * @attr label - The word, already translated.
 * @attr tone - help | harm | plain (default).
 */
export class McCampaignMark extends LitElement {
  static override styles = [McCampaignMarkStyles];

  static override properties: PropertyDeclarations = {
    label: { type: String },
    tone: { type: String, reflect: true },
  };

  declare label: string;
  declare tone: CampaignMarkTone;

  constructor() {
    super();
    this.label = "";
    this.tone = "plain";
  }

  override render() {
    return html`${this.label}`;
  }
}
