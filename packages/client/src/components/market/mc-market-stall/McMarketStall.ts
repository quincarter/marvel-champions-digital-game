import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import "../mc-market-cell/mc-market-cell.js";
import { MarketElement } from "../shared/MarketElement.js";
import { EntranceStyles } from "../../campaign/shared/entrance.styles.js";
import { MarketTextStyles } from "../shared/market.styles.js";
import type { MarketLayout, MarketStallModel } from "../market.types.js";
import { McMarketStallStyles } from "./mc-market-stall.styles.js";

/** The most cards the arrival turns over. */
const ARRIVING_MAX = 6;

/**
 * # Market stall
 * The whole stall as one list of price tiers: each a "2 UNITS · 4 CARDS" heading over its rule and a grid of shelf cards (one column
 * on a phone, two on a sideways phone or an upright tablet, two or three on a wide screen), then the dashed "END OF THE STALL" slot.
 * Nothing is cut off: a cell is as tall as its card's whole text.
 *
 * @element mc-market-stall
 * @prop model - `MarketStallModel`.
 * @attr layout - `MarketLayout`.
 * @attr columns - How many columns of cards.
 */
export class McMarketStall extends MarketElement {
  static override styles = [MarketTextStyles, EntranceStyles, McMarketStallStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    layout: { type: String, reflect: true },
    columns: { type: Number, reflect: true },
    focusedStop: { type: String },
  };

  declare model: MarketStallModel | null;
  declare layout: MarketLayout;
  declare columns: number;
  /** The focus route's current stop: its card shows the legend. */
  declare focusedStop: string;

  constructor() {
    super();
    this.model = null;
    this.layout = "wide";
    this.columns = 2;
    this.focusedStop = "";
  }

  /** The tier heading for `price`, to scroll to. */
  tierHeading(price: number): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(`[data-tier="${price}"]`);
  }

  /** Where tier `price`'s last card ends (viewport pixels), or null: the jump keeps it above the action bar. */
  tierBottom(price: number): number | null {
    const cards = this.tierHeading(price)?.parentElement?.querySelector<HTMLElement>(".cards");
    return cards ? cards.getBoundingClientRect().bottom : null;
  }

  /** The tiers' prices with the heading's offset from the top of this element, in order: what the chips light from. */
  tierOffsets(): readonly { readonly price: number; readonly top: number; readonly first: string | null }[] {
    const base = this.getBoundingClientRect().top;
    return [...this.renderRoot.querySelectorAll<HTMLElement>("[data-tier]")].map((heading) => ({
      price: Number(heading.dataset.tier),
      top: heading.getBoundingClientRect().top - base,
      first: heading.dataset.first ?? null,
    }));
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    this.style.setProperty("--columns", String(this.columns));
    // The arrival turns over only the cards in the first view: two rows of them.
    const first = new Set(
      m.tiers
        .flatMap((tier) => tier.cards)
        .slice(0, Math.min(ARRIVING_MAX, this.columns * 2))
        .map((card) => card.cardId),
    );
    let arriving = 0;
    return html`${
        m.tiers.length === 0
          ? html`<p class="body empty">${m.empty ?? ""}</p>`
          : repeat(
              m.tiers,
              (tier) => tier.price,
              (tier) =>
                html`<section class="tier">
                  <div class="heading" data-tier=${tier.price} data-first=${tier.cards[0]?.cardId ?? ""}>
                    <span class="display units">${tier.heading}</span>
                    <span class="label count">${tier.count}</span>
                  </div>
                  <div class="cards">
                    ${repeat(
                      tier.cards,
                      (card) => card.cardId,
                      (card) =>
                        html`<mc-market-cell
                          class=${first.has(card.cardId) ? `arrive a${arriving++}` : ""}
                          layout=${this.layout}
                          .legend=${card.stop === this.focusedStop ? m.legend : null}
                          .model=${card}
                        ></mc-market-cell>`,
                    )}
                  </div>
                </section>`,
            )
      }
      <div class="end">
        <span class="display end-title">${m.end.title}</span>
        ${m.end.note ? html`<span class="body end-note">${m.end.note}</span>` : nothing}
      </div>`;
  }
}
