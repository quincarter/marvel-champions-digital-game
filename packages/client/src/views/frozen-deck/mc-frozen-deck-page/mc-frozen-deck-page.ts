import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import "../../../components/frozen-deck/mc-frozen-breakdown/mc-frozen-breakdown.js";
import "../../../components/frozen-deck/mc-frozen-open/mc-frozen-open.js";
import { FROZEN_DECK_FEATURE } from "../../../components/frozen-deck/frozen-deck.feature.js";
import type { FrozenDeckEvent, FrozenDeckPageModel } from "../../../components/frozen-deck/frozen-deck.types.js";
import { McFrozenDeckPageStyles } from "./mc-frozen-deck-page.styles.js";

/**
 * # Frozen deck (page)
 * The read-only summary an Expert campaign shows in place of the deck builder once the freeze has locked a seat's deck, composed in the
 * shared campaign frame (`mc-campaign-page`: the faded box art, the ink bar with Back, the hero's name and EXPERT CAMPAIGN): the yellow freeze
 * banner, the breakdown of what is locked and what is open, the list of what is still yours to change and, in the frame's action slot, the
 * ink bar (THE MARKET beside Done). While it loads, or when the run cannot be read, the shared status (`mc-campaign-status`) stands in for all
 * of it. The scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-frozen-deck` (a `FrozenDeckEvent`); every control is a
 * `data-stop`.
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

  readonly #say = (type: FrozenDeckEvent["type"]) => (event: Event) => {
    event.stopPropagation();
    this.#relay.say({ type });
  };

  #market(m: FrozenDeckPageModel) {
    const market = m.market;
    if (!market) return nothing;
    return html`<mc-button
      class="market"
      kind="onInk"
      display
      pressable
      data-stop="market"
      .label=${market.label.toLocaleUpperCase()}
      ?disabled=${!market.enabled}
      .reason=${market.reason ?? ""}
      @mc-press=${(event: Event) => {
        event.stopPropagation();
        if (market.enabled) this.#relay.say({ type: "market" });
      }}
    ></mc-button>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const bar = m.bar;
    return html`<mc-campaign-page
      .art=${m.art ? { ...m.art, cover: { x: 0.5, y: 0.2 } } : null}
      .heading=${bar.title}
      .right=${bar.right}
      .backLabel=${bar.backLabel}
      .backGlyph=${bar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${this.#say("back")}
    >
      ${
        m.status
          ? html`<mc-campaign-status
              kind=${m.status.busy ? "loading" : "error"}
              .message=${m.status.message}
              .retryLabel=${m.status.retryLabel ?? ""}
              @mc-campaign-retry=${this.#say("retry")}
            ></mc-campaign-status>`
          : html`<div class="body">
              <div class="left">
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
              <mc-frozen-open class="right" .model=${m.open}></mc-frozen-open>
            </div>`
      }
      ${
        m.done
          ? html`<div class="bar" slot="actions">
              ${this.#market(m)}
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
      }
    </mc-campaign-page>`;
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
