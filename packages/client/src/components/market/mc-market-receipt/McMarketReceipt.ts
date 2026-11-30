import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { MarketBoxStyles, MarketTextStyles } from "../shared/market.styles.js";
import type { MarketReceiptModel } from "../market.types.js";
import { McMarketReceiptStyles } from "./mc-market-receipt.styles.js";

/**
 * # Market receipt
 * "THIS VISIT": every line bought or in the cart (the hero, the card and the units it costs, with "(in cart)" on a line not yet bought),
 * then what each seat keeps for later. With no `heading` it is the box alone (the phone's receipt sheet).
 *
 * @element mc-market-receipt
 * @prop model - `MarketReceiptModel`.
 */
export class McMarketReceipt extends LitElement {
  static override styles = [MarketTextStyles, MarketBoxStyles, McMarketReceiptStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    bare: { type: Boolean, reflect: true },
  };

  declare model: MarketReceiptModel | null;
  declare bare: boolean;

  constructor() {
    super();
    this.model = null;
    this.bare = false;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`${
        this.bare
          ? nothing
          : html`<div class="head"><span class="display heading">${m.heading.toLocaleUpperCase()}</span></div>`
      }
      <div class="box receipt">
        <span class="row-title title">${m.title}</span>
        ${m.none ? html`<span class="body none">${m.none}</span>` : nothing}
        ${m.lines.map(
          (line) =>
            html`<div class="line">
              <span class="what"
                >${line.text}${line.inCart ? html` <span class="meta">${line.inCart}</span>` : nothing}</span
              >
              <span class="row-title amount">${line.amount}</span>
            </div>`,
        )}
        <div class="kept">
          <span class="body">${m.keptLabel}</span>
          <span class="display kept-value">${m.kept}</span>
        </div>
      </div>`;
  }
}
