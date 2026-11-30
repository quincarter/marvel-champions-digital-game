import { html, LitElement, type PropertyDeclarations } from "lit";
import { McCampaignPipsStyles } from "./mc-campaign-pips.styles.js";
import type { PipState } from "./mc-campaign-pips.types.js";

/**
 * # Campaign issue pips
 * One box per issue: a filled light box for an issue done, the red one (ringed in light) for the issue up next, an outlined
 * one for the rest. The pips sit on an ink panel that is dark in both modes, so the light colour is no theme token.
 *
 * @element mc-campaign-pips
 * @prop pips - `PipState[]`.
 * @attr label - The strip's accessible name, already translated.
 * @attr height - A box's height in px (7).
 */
export class McCampaignPips extends LitElement {
  static override styles = [McCampaignPipsStyles];

  static override properties: PropertyDeclarations = {
    pips: { attribute: false },
    label: { type: String },
    height: { type: Number },
  };

  declare pips: readonly PipState[];
  declare label: string;
  declare height: number;

  constructor() {
    super();
    this.pips = [];
    this.label = "";
    this.height = 7;
  }

  override render() {
    this.style.setProperty("--pip-height", `${this.height}px`);
    return html`<div class="strip" role="img" aria-label=${this.label}>
      ${this.pips.map((state) => html`<span class="pip" data-state=${state}></span>`)}
    </div>`;
  }
}
