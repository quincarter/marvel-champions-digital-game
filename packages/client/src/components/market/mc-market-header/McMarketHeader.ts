import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import "../mc-market-chip/mc-market-chip.js";
import "../mc-market-wallet/mc-market-wallet.js";
import { MarketElement } from "../shared/MarketElement.js";
import { MarketTextStyles } from "../shared/market.styles.js";
import type { MarketEvent, MarketHeaderModel, MarketLayout } from "../market.types.js";
import { McMarketHeaderStyles } from "./mc-market-header.styles.js";

/**
 * # Market header
 * What stays pinned over the scrolling list: every seat's wallet (two to a row on a phone), then the chip row ("PRICE" or "ON THE
 * SHELF", then one "jump to price" chip per price the stall sells) and, off a phone, the "only what I can afford" filter, a checkbox
 * whose tick and words say the state. A phone held sideways puts it all in a left pane with the chips in a grid.
 *
 * @element mc-market-header
 * @prop model - `MarketHeaderModel`.
 * @attr layout - `MarketLayout`.
 * @fires mc-market - `{ type: "jump" | "affordable" }`, from the chips and the filter.
 */
export class McMarketHeader extends MarketElement {
  static override styles = [MarketTextStyles, McMarketHeaderStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    layout: { type: String, reflect: true },
  };

  declare model: MarketHeaderModel | null;
  declare layout: MarketLayout;

  constructor() {
    super();
    this.model = null;
    this.layout = "wide";
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const phone = this.layout === "phone" || this.layout === "phoneLandscape";
    return html`<div class="wallets">
        ${repeat(
          m.wallets,
          (wallet) => wallet.name,
          (wallet) => html`<mc-market-wallet .model=${wallet}></mc-market-wallet>`,
        )}
      </div>
      <div class="chips-row">
        ${this.layout === "phoneLandscape" ? html`<span class="label lead">${m.jumpLabel}</span>` : nothing}
        ${
          this.layout === "phoneLandscape"
            ? nothing
            : phone
              ? html`<span class="label lead">${m.lead}</span>`
              : html`<span class="display lead-big">${m.lead.toLocaleUpperCase()}</span>`
        }
        ${!phone && this.layout === "wide" ? html`<span class="body hint">${m.hint}</span>` : nothing}
        <div class="chips">
          ${repeat(
            m.chips,
            (chip) => chip.price,
            (chip) => html`<mc-market-chip .model=${chip} jump-label=${m.jumpLabel}></mc-market-chip>`,
          )}
        </div>
        ${
          phone
            ? nothing
            : html`<mc-check-row
                class="afford"
                .stop=${"afford"}
                .name=${m.afford.label}
                ?checked=${m.afford.checked}
                .action=${{ type: "affordable" } satisfies MarketEvent}
              ></mc-check-row>`
        }
      </div>`;
  }
}
