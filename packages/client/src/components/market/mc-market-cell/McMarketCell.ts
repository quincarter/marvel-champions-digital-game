import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { McPress } from "@mc/ui";
import { MarketTextStyles } from "../shared/market.styles.js";
import type { MarketCellModel, MarketEvent, MarketLayout, MarketLegendModel } from "../market.types.js";
import { McMarketCellStyles } from "./mc-market-cell.styles.js";

/**
 * # Market shelf card
 * One card of the stall: its picture with the price stamped on its corner, its type, its name and its whole text, and a tag that says
 * its state in words ("IN YOUR CART", "GROOT BOUGHT IT", "TIER FULL (4)", "NEED 2"). A tap adds it to the cart or takes it out; a card
 * out of reach (too dear, taken, tier full) takes no tap but can still be read (a hold, or the route's Inspect). A card in the cart has
 * a heavy yellow frame and says it is pressed (`aria-pressed`). The mouse over the picture opens the card hover popover.
 *
 * @element mc-market-cell
 * @prop model - `MarketCellModel`.
 * @attr layout - `MarketLayout`: a phone puts the text beside the picture, wider screens under it.
 * @fires mc-pressed - `PressDetail` whose `action` is `{ type: "toggle", cardId, price }`, and for a hold `{ type: "inspect", cardId, note }`.
 */
export class McMarketCell extends McPress {
  static override styles = [MarketTextStyles, McMarketCellStyles];

  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    model: { attribute: false },
    layout: { type: String, reflect: true },
    state: { type: String, reflect: true },
    legend: { attribute: false },
  };

  declare model: MarketCellModel | null;
  declare layout: MarketLayout;
  declare state: string;
  /** The legend to draw over this card (it is the focused one), or null. */
  declare legend: MarketLegendModel | null;

  constructor() {
    super();
    this.model = null;
    this.layout = "wide";
    this.state = "live";
    this.legend = null;
    this.inspectWhenDisabled = true;
  }

  protected override semantics() {
    return { role: "button", pressed: this.state === "inCart" };
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model")) return;
    const m = this.model;
    const reach = m !== null && m.state !== "dim";
    this.stop = m?.stop ?? "";
    this.state = m?.state ?? "live";
    this.disabled = !reach;
    this.action = reach ? ({ type: "toggle", cardId: m.cardId, price: m.price } satisfies MarketEvent) : null;
    this.holdAction = m ? ({ type: "inspect", cardId: m.cardId, note: m.tag ?? "" } satisfies MarketEvent) : null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="thumb">
        <mc-card-art
          hover-only
          card-id=${m.cardId}
          .picture=${m.picture}
          ground="parchment"
          .frame=${1.5}
        ></mc-card-art>
        <span class="display price">${m.priceLabel}</span>
      </div>
      <div class="head">
        ${this.layout === "phoneLandscape" ? nothing : html`<span class="label kind">${m.kind}</span>`}
        <span class="row-title name">${m.name.toLocaleUpperCase()}</span>
      </div>
      ${m.detail ? html`<p class="body detail">${m.detail}</p>` : nothing}
      ${
        this.legend
          ? html`<div class="legend" aria-hidden="true">
              ${this.legend.items.map(
                (item) =>
                  html`<span class="legend-item"
                    ><mc-glyph
                      .specs=${item.glyph.specs}
                      .height=${item.glyph.height}
                      .ground=${item.glyph.ground}
                      .openness=${1}
                      ?still=${item.glyph.still}
                    ></mc-glyph
                    ><span class="label">${item.text}</span></span
                  >`,
              )}
            </div>`
          : nothing
      }
      ${m.tag ? html`<span class="tag">${m.tag.toLocaleUpperCase()}</span>` : nothing}`;
  }
}
