import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { ThemeStyles } from "@mc/ui";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import { layoutScale } from "../../../dom/scroll-geometry.js";
import { ModalController } from "../../../dom/modal-controller.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import "../../../components/market/mc-market-bar/mc-market-bar.js";
import "../../../components/market/mc-market-header/mc-market-header.js";
import "../../../components/market/mc-market-keeper/mc-market-keeper.js";
import { EntranceController } from "../../../components/campaign/shared/entrance.controller.js";
import { EntranceStyles } from "../../../components/campaign/shared/entrance.styles.js";
import "../../../components/market/mc-market-notes/mc-market-notes.js";
import "../../../components/market/mc-market-prompt/mc-market-prompt.js";
import "../../../components/market/mc-market-receipt/mc-market-receipt.js";
import "../../../components/market/mc-market-sheet/mc-market-sheet.js";
import "../../../components/market/mc-market-stall/mc-market-stall.js";
import { MARKET_FEATURE } from "../../../components/market/market.feature.js";
import type { McMarketBar } from "../../../components/market/mc-market-bar/McMarketBar.js";
import type { McMarketSheet } from "../../../components/market/mc-market-sheet/McMarketSheet.js";
import type { McMarketStall } from "../../../components/market/mc-market-stall/McMarketStall.js";
import type { MarketEvent } from "../../../components/market/market.types.js";
import { TIER_AIR, tierScrollDelta } from "./tier-scroll.js";
import { McMarketPageStyles } from "./mc-market-page.styles.js";
import type { MarketPageModel } from "./mc-market-page.types.js";

/**
 * # Campaign Market (page)
 * The whole screen as one element that only composes: the faded box art, the ink top bar, then by layout either art |
 * wallets, chips and the stall | This visit (wide), or the pinned wallets and chips over the one scrolling stall (a
 * phone, an upright tablet), and the ink bar with the cart and Done. A box with a stall keeper (#1682) has them greet
 * the player: beside the art on a wide screen or an upright tablet, a compact row at the head of the list on a phone.
 * The first time the shelf is there the arrival plays once (the keeper's bubble, then the first cards turn over); any
 * press ends it. The tier at the top of the list lights its price chip (the page's own view state); a chip, the
 * shoulder buttons and the page keys scroll the stall through `jumpTo`, `stepTier` and `scroller`. The receipt is a
 * modal sheet.
 *
 * @element mc-market-page
 * @prop model - `MarketPageModel`.
 * @attr layout - Set from the model.
 * @attr desktop - Set from the model.
 * @attr entering - While the arrival plays.
 * @fires mc-market - `MarketEvent`, from any part.
 * @fires mc-market-rendered - When the arrival ends: the parts are in place, so the stops' rects are read again.
 */
export class McMarketPage extends LitElement {
  static override styles = [ThemeStyles, EntranceStyles, McMarketPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    layout: { type: String, reflect: true },
    desktop: { type: Boolean, reflect: true },
    activePrice: { state: true },
    focusedStop: { type: String },
  };

  declare model: MarketPageModel | null;
  declare layout: string;
  declare desktop: boolean;
  /** The focus route's current stop, set by the scene: the card it names shows the pad legend. */
  declare focusedStop: string;
  /** The tier at the top of the list. */
  declare activePrice: number | null;
  /** The tier the shoulder buttons last jumped to; cleared by a scroll of the player's own. */
  #stepped: number | null = null;
  #programmatic = false;
  readonly #relay = new FeatureRelay<MarketEvent>(this, MARKET_FEATURE);
  /** The receipt sheet is a modal over the page: dialog semantics, the frame's parts inert behind it, focus in and back, Escape. */
  readonly #modal = new ModalController(this, {
    open: () => this.model?.shelf?.sheet != null,
    dialog: () => this.renderRoot.querySelector<McMarketSheet>("mc-market-sheet")?.dialog ?? null,
    label: () => this.model?.shelf?.sheet?.label ?? "",
    background: () => this.renderRoot.querySelector("mc-campaign-page")?.background ?? [],
    dismiss: () => this.#relay.say({ type: "receipt", open: false }),
    returnFocus: () => this.renderRoot.querySelector<McMarketBar>("mc-market-bar")?.receiptButton ?? null,
    focusIn: () => this.renderRoot.querySelector<McMarketSheet>("mc-market-sheet")?.closeButton ?? null,
  });

  /** The arrival's length: the sixth card's turn (250ms + 5 × 70ms + 280ms) is its last beat. */
  readonly #entrance = new EntranceController(this, {
    durationMs: 900,
    onDone: () => this.dispatchEvent(new CustomEvent("mc-market-rendered")),
  });

  constructor() {
    super();
    this.model = null;
    this.layout = "wide";
    this.desktop = false;
    this.focusedStop = "";
    this.activePrice = null;
  }

  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".shelf");
  }

  /** The scroller that holds `control`: the stall's, the receipt column's or the sideways phone's left pane. */
  scrollerFor(control: Element | null): HTMLElement | null {
    const own = ["mc-market-header", ".shelf", ".right"]
      .map((selector) => this.renderRoot.querySelector<HTMLElement>(selector))
      .filter(
        (scroller): scroller is HTMLElement => scroller !== null && scroller.scrollHeight > scroller.clientHeight,
      );
    return scrollerHolding(control, own) ?? this.scroller;
  }

  get #stall(): McMarketStall | null {
    return this.renderRoot.querySelector<McMarketStall>("mc-market-stall");
  }

  /** Scrolls the stall to `price`'s tier: its heading at the top, or, for a tier taller than the list, its cards ending above the bar (`tier-scroll.ts`). Returns the tier's first card, or null. */
  jumpTo(price: number): string | null {
    const stall = this.#stall;
    const shelf = this.scroller;
    const heading = stall?.tierHeading(price);
    if (!stall || !shelf || !heading) return null;
    this.#programmatic = true;
    const port = shelf.getBoundingClientRect();
    const headingTop = heading.getBoundingClientRect().top;
    // Everything measured is in screen pixels; the air is a layout size, and so is the scroll.
    const scale = layoutScale(shelf).y;
    shelf.scrollTop +=
      tierScrollDelta({
        headingTop,
        tierBottom: stall.tierBottom(price) ?? headingTop,
        portTop: port.top,
        portHeight: port.height,
        air: TIER_AIR * scale,
      }) / scale;
    this.activePrice = price;
    setTimeout(() => (this.#programmatic = false), 80);
    return heading.dataset.first || null;
  }

  /** LB / RB: the previous or next price tier. Returns the focus key of its first card (`cart:<id>`), or null. */
  stepTier(direction: 1 | -1, fresh: boolean): string | null {
    const tiers = this.#stall?.tierOffsets() ?? [];
    if (tiers.length === 0) return null;
    const from = this.#stepped ?? this.activePrice ?? tiers[0]!.price;
    const at = Math.max(
      0,
      tiers.findIndex((tier) => tier.price === from),
    );
    const next = fresh ? tiers[0]! : tiers[Math.min(tiers.length - 1, Math.max(0, at + direction))]!;
    this.jumpTo(next.price);
    this.#stepped = next.price;
    return next.first ? `cart:${next.first}` : null;
  }

  protected override updated(): void {
    // The frame draws its own parts after this page does: the modal makes them inert once they exist.
    if (this.model?.shelf?.sheet) {
      const frame = this.renderRoot.querySelector("mc-campaign-page");
      const sheet = this.renderRoot.querySelector<McMarketSheet>("mc-market-sheet");
      // The sheet's dialog and Close live in its own tree: sync once the frame and the sheet have both drawn.
      void Promise.all([frame?.updateComplete, sheet?.updateComplete]).then(() => this.#modal.sync());
    }
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("model")) return;
    // Before the render, so the first frame already starts from the beginning. Only a stall with a keeper is arrived at.
    if (this.model?.shelf?.keeper) {
      const { openingKey, reducedMotion } = this.model;
      this.#entrance.play(reducedMotion ?? false, openingKey && `market:${openingKey}`);
    }
    this.layout = this.model?.layout ?? "wide";
    this.desktop = this.model?.desktop ?? false;
    const prices = this.model?.shelf?.header.chips.filter((chip) => chip.enabled).map((chip) => chip.price) ?? [];
    if (this.activePrice === null || !prices.includes(this.activePrice)) this.activePrice = prices[0] ?? null;
  }

  /** Lights the chip of the tier at the top of the list (the last heading at or above the list's top). */
  readonly #onScroll = (): void => {
    if (!this.#programmatic) this.#stepped = null;
    const stall = this.#stall;
    const shelf = this.scroller;
    if (!stall || !shelf) return;
    const line = shelf.getBoundingClientRect().top + 40 * layoutScale(shelf).y;
    const base = stall.getBoundingClientRect().top;
    let active: number | null = null;
    for (const tier of stall.tierOffsets()) {
      if (base + tier.top <= line) active = tier.price;
      else break;
    }
    active ??= stall.tierOffsets()[0]?.price ?? null;
    if (active !== this.activePrice) this.activePrice = active;
  };

  #art(model: MarketPageModel, note: boolean) {
    return model.stallArt
      ? html`<mc-picture-tile
          .picture=${{ ...model.stallArt, cover: { x: 0.5, y: 0.2, centered: true } }}
          .frame=${2}
        ></mc-picture-tile>`
      : note
        ? html`<div class="art-note">${model.stallArtNote}</div>`
        : nothing;
  }

  #keeper(model: MarketPageModel, compact: boolean) {
    const keeper = model.shelf?.keeper;
    // On a wide screen the stall's picture stands right under the keeper, so the bubble speaks from the man in it.
    const atPicture = model.layout === "wide" && keeper?.face != null && model.stallArt != null;
    return keeper
      ? html`<mc-market-keeper ?compact=${compact} ?at-picture=${atPicture} .model=${keeper}></mc-market-keeper>`
      : nothing;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const bar = m.topBar;
    const shelf = m.shelf;
    const small = m.layout === "phone" || m.layout === "phoneLandscape";
    const header = shelf
      ? {
          ...shelf.header,
          chips: shelf.header.chips.map((chip) => ({ ...chip, active: chip.price === this.activePrice })),
        }
      : null;
    return html`<mc-campaign-page
      .art=${m.art}
      .heading=${bar.title}
      .right=${bar.right}
      .backLabel=${bar.backLabel}
      .backName=${bar.backName}
      .backGlyph=${bar.backGlyph}
      ?compact=${m.layout === "phone" || m.layout === "phoneLandscape"}
      @mc-campaign-back=${(event: Event) => {
        event.stopPropagation();
        this.#relay.say({ type: "back" });
      }}
    >
      ${m.layout === "phoneLandscape" ? html`<mc-stamp slot="end" tone="heal" .label=${m.stamp.label}></mc-stamp>` : nothing}
      ${
        shelf && header
          ? html`<div class="main">
                <aside class="left ${shelf.keeper ? "kept" : ""}">
                  <mc-stamp class="stamp" tone="heal" .label=${m.stamp.label}></mc-stamp>
                  ${small ? nothing : this.#keeper(m, false)}
                  <div class="art">${this.#art(m, true)}</div>
                  <mc-market-prompt class="prompt" .model=${shelf.prompt}></mc-market-prompt>
                </aside>
                <div class="mid">
                  <mc-market-header layout=${m.layout} .model=${header}></mc-market-header>
                  <div class="shelf" @scroll=${this.#onScroll}>
                    ${small ? this.#keeper(m, true) : nothing}
                    <div class="intro">
                      ${
                        // The keeper stands where a phone's small picture did, so the shelf starts no lower.
                        shelf.keeper ? nothing : html`<div class="art small">${this.#art(m, false)}</div>`
                      }
                      <div class="intro-text">
                        <mc-stamp tone="heal" .label=${m.stamp.label}></mc-stamp>
                        <mc-market-prompt intro .model=${shelf.prompt}></mc-market-prompt>
                      </div>
                    </div>
                    <mc-market-stall
                      layout=${m.layout}
                      .columns=${m.columns}
                      .focusedStop=${this.focusedStop}
                      .model=${shelf.stall}
                    ></mc-market-stall>
                  </div>
                </div>
                <aside class="right">
                  <mc-market-receipt .model=${shelf.receipt}></mc-market-receipt>
                  <mc-market-notes .model=${shelf.notes}></mc-market-notes>
                </aside>
              </div>
              ${shelf.notice ? html`<p class="notice" role="alert">${shelf.notice}</p>` : nothing}
              <mc-market-bar slot="actions" layout=${m.layout} .model=${shelf.bar}></mc-market-bar>
              ${shelf.sheet ? html`<mc-market-sheet slot="overlay" .model=${shelf.sheet}></mc-market-sheet>` : nothing}`
          : html`<mc-campaign-status
              kind=${m.retry ? "error" : "loading"}
              .message=${m.status ?? ""}
              .retryLabel=${m.retry ?? ""}
              @mc-campaign-retry=${(event: Event) => {
                event.stopPropagation();
                this.#relay.say({ type: "retry" });
              }}
            ></mc-campaign-status>`
      }
    </mc-campaign-page>`;
  }
}

if (!customElements.get("mc-market-page")) {
  customElements.define("mc-market-page", McMarketPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-market-page": McMarketPage;
  }
}
