import { html, nothing, type PropertyDeclarations } from "lit";
import { MarketElement } from "../shared/MarketElement.js";
import { MarketTextStyles } from "../shared/market.styles.js";
import type { MarketBarModel, MarketLayout } from "../market.types.js";
import { McMarketBarStyles } from "./mc-market-bar.styles.js";

/**
 * # Market bar
 * The ink bar at the bottom: whose cart it is and what is in it ("2 CARDS · 5U", or EMPTY), Receipt on a phone (it opens the receipt
 * sheet) and the one "Done shopping" button, which is dimmed while a checkout is under way. An upright tablet spells the cart out and
 * what each seat keeps for later; a phone stacks the cart row over Done.
 *
 * @element mc-market-bar
 * @prop model - `MarketBarModel`.
 * @attr layout - `MarketLayout`.
 * @fires mc-market - `{ type: "done" }`, and `{ type: "receipt", open: true }` from Receipt.
 */
export class McMarketBar extends MarketElement {
  static override styles = [MarketTextStyles, McMarketBarStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    layout: { type: String, reflect: true },
  };

  declare model: MarketBarModel | null;
  declare layout: MarketLayout;

  constructor() {
    super();
    this.model = null;
    this.layout = "wide";
  }

  /** Receipt, where focus returns when the sheet closes. */
  get receiptButton(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".receipt");
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const small = this.layout === "phone" || this.layout === "phoneLandscape";
    return html`${
        m.spelled
          ? html`<div class="spelled">
              <span class="label tag">${m.cartLabel}</span>
              <span class="row-title lines">${m.spelled.lines}</span>
              <span class="label kept-tag">${m.spelled.keptLabel}</span>
              <span class="display kept">${m.spelled.kept}</span>
            </div>`
          : html`<div class="cart">
              <span class="label tag">${m.cartLabel}</span>
              <span class="display summary">${m.summary}</span>
            </div>`
      }
      ${
        small
          ? html`<mc-button
              class="receipt"
              kind="onInk"
              data-stop="receipt"
              .label=${m.receipt}
              @mc-press=${(event: Event) => {
                event.stopPropagation();
                this.emit({ type: "receipt", open: true });
              }}
            ></mc-button>`
          : nothing
      }
      <mc-hint-button
        class="done"
        kind="primary"
        display
        data-stop="done"
        .label=${m.done.toLocaleUpperCase()}
        ?disabled=${m.busy}
        .glyph=${m.glyph}
        @mc-press=${(event: Event) => {
          event.stopPropagation();
          if (!m.busy) this.emit({ type: "done" });
        }}
      ></mc-hint-button>`;
  }
}
