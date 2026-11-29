import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/frozen-deck/mc-frozen-breakdown/mc-frozen-breakdown.js";
import "../../../components/frozen-deck/mc-frozen-open/mc-frozen-open.js";
import { FROZEN_DECK_FEATURE } from "../../../components/frozen-deck/frozen-deck.feature.js";
import type { FrozenDeckEvent, FrozenDeckPageModel } from "../../../components/frozen-deck/frozen-deck.types.js";
import { McFrozenDeckPageStyles } from "./mc-frozen-deck-page.styles.js";

/**
 * # Frozen deck (page)
 * The read-only summary an Expert campaign shows in place of the deck builder once the freeze has locked a seat's deck, as one
 * element that only composes: the box art faded across the page, the ink bar (Back, the hero's name, EXPERT CAMPAIGN), the yellow
 * freeze banner, the breakdown of what is locked and what is open, the list of what is still yours to change and the ink action
 * bar (THE MARKET beside Done). While it loads, or when the run cannot be read, one message and Back (and Try again) stand in
 * for all of it. The scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-frozen-deck` (a `FrozenDeckEvent`);
 * every control is a `data-stop`.
 *
 * @element mc-frozen-deck-page
 * @prop model - `FrozenDeckPageModel`.
 * @attr phone - Set from the model: tighter gutters, two buttons across the bar.
 * @attr wide - Set from the model: the breakdown and the open list side by side.
 * @fires mc-frozen-deck - `FrozenDeckEvent`.
 */
export class McFrozenDeckPage extends LitElement {
  static override styles = [ThemeStyles, McFrozenDeckPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
    wide: { type: Boolean, reflect: true },
  };

  declare model: FrozenDeckPageModel | null;
  declare phone: boolean;
  declare wide: boolean;
  readonly #relay = new FeatureRelay<FrozenDeckEvent>(this, FROZEN_DECK_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.phone = false;
    this.wide = false;
  }

  /** The scroller the stick and the page keys move. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
    this.wide = this.model?.wide ?? false;
  }

  #say(type: FrozenDeckEvent["type"]) {
    return (event: Event): void => {
      event.stopPropagation();
      this.#relay.say({ type });
    };
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const bar = m.bar;
    return html`${
        m.art
          ? html`<mc-picture-tile
              class="page-art"
              .picture=${{ ...m.art, cover: { x: 0.5, y: 0.2 } }}
              .frame=${0}
            ></mc-picture-tile>`
          : nothing
      }
      <mc-top-bar
        .heading=${bar.title}
        .right=${bar.right}
        .backLabel=${bar.backLabel}
        .backName=${bar.backName}
        .backGlyph=${bar.backGlyph}
        ?compact=${m.phone}
        @mc-press=${this.#say("back")}
      ></mc-top-bar>
      <div class="body">
        ${
          m.status
            ? html`<p class="message" role=${m.status.busy ? "status" : "alert"}>${m.status.message}</p>
                ${
                  m.status.retryLabel
                    ? html`<mc-button
                        class="retry"
                        kind="primary"
                        display
                        data-stop="retry"
                        .label=${m.status.retryLabel.toLocaleUpperCase()}
                        @mc-press=${this.#say("retry")}
                      ></mc-button>`
                    : nothing
                }`
            : html`<div class="left">
                  ${
                    m.banner
                      ? html`<div class="banner">
                          <p class="title">${m.banner.title}</p>
                          <p class="reason">${m.banner.reason}</p>
                        </div>`
                      : nothing
                  }
                  <mc-frozen-breakdown .model=${m.breakdown}></mc-frozen-breakdown>
                </div>
                <mc-frozen-open class="right" .model=${m.open}></mc-frozen-open>`
        }
      </div>
      ${
        m.done
          ? html`<div class="bar">
              ${
                m.market
                  ? html`<mc-button
                      class="market"
                      kind="onInk"
                      display
                      pressable
                      data-stop="market"
                      .label=${m.market.label.toLocaleUpperCase()}
                      ?disabled=${!m.market.enabled}
                      .reason=${m.market.reason ?? ""}
                      @mc-press=${(event: Event) => {
                        event.stopPropagation();
                        if (m.market?.enabled) this.#relay.say({ type: "market" });
                      }}
                    ></mc-button>`
                  : nothing
              }
              <mc-hint-button
                class="done"
                kind="primary"
                display
                data-stop="done"
                .label=${m.done.label.toLocaleUpperCase()}
                .glyph=${m.done.glyph}
                @mc-press=${this.#say("done")}
              ></mc-hint-button>
            </div>`
          : nothing
      }`;
  }
}

if (!customElements.get("mc-frozen-deck-page")) {
  customElements.define("mc-frozen-deck-page", McFrozenDeckPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-frozen-deck-page": McFrozenDeckPage;
  }
}
