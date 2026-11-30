import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { MarketBoxStyles, MarketTextStyles } from "../shared/market.styles.js";
import type { MarketPromptModel } from "../market.types.js";
import { McMarketPromptStyles } from "./mc-market-prompt.styles.js";

/**
 * # Market printed line
 * The rulebook's own sentence for the Market and the page it cites. By default a white box with the citation over the line; `intro`
 * (a phone) is bare, with the citation under the line.
 *
 * @element mc-market-prompt
 * @prop model - `MarketPromptModel`.
 * @attr intro - Bare, the citation under the line.
 */
export class McMarketPrompt extends LitElement {
  static override styles = [MarketTextStyles, MarketBoxStyles, McMarketPromptStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    intro: { type: Boolean, reflect: true },
  };

  declare model: MarketPromptModel | null;
  declare intro: boolean;

  constructor() {
    super();
    this.model = null;
    this.intro = false;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const cite = html`<span class="label cite">${m.citation}</span>`;
    return html`<div class="${this.intro ? "plain" : "box"}">
      ${this.intro ? nothing : cite}
      <p class="text">${m.text}</p>
      ${this.intro ? cite : nothing}
    </div>`;
  }
}
