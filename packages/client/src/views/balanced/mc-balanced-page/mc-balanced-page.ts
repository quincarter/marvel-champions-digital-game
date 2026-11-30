import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/balanced/mc-balanced-option/mc-balanced-option.js";
import "../../../components/balanced/mc-balanced-pane/mc-balanced-pane.js";
import { BALANCED_FEATURE } from "../../../components/balanced/balanced.feature.js";
import type { BalancedEvent, BalancedPageModel } from "../../../components/balanced/balanced.types.js";
import { McBalancedPageStyles } from "./mc-balanced-page.styles.js";

/**
 * # Campaign Balanced (page)
 * The prompt a Galaxy's Most Wanted run shows before the Roster, as one element that only composes: the box art faded across the page, the
 * ink bar (Back to the Cover, "How to play"), the heading and why, the two mode cards (Play as normal, Rebalance), the credit button and
 * the coloured pane (the option picked: its changes and, for Rebalance, the optional toggles), beside the choice where it fits and under
 * it on a phone, and the ink action bar with the one Continue button. The body scrolls natively; Continue lives in the bar, outside it. The
 * scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-balanced` (a `BalancedEvent`); every control is a `data-stop`.
 *
 * @element mc-balanced-page
 * @prop model - `BalancedPageModel`.
 * @attr phone - Set from the model: tighter gutters.
 * @attr split - Set from the model: the pane beside the choice.
 * @fires mc-balanced - `BalancedEvent`.
 */
export class McBalancedPage extends LitElement {
  static override styles = [ThemeStyles, McBalancedPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
    split: { type: Boolean, reflect: true },
    wide: { type: Boolean, reflect: true },
  };

  declare model: BalancedPageModel | null;
  declare phone: boolean;
  declare split: boolean;
  declare wide: boolean;
  readonly #relay = new FeatureRelay<BalancedEvent>(this, BALANCED_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.phone = false;
    this.split = false;
    this.wide = false;
  }

  /** The scroller the stick and the page keys move. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
    this.split = this.model?.split ?? false;
    this.wide = this.model?.wide ?? false;
  }

  #say(event: BalancedEvent) {
    return (e: Event): void => {
      e.stopPropagation();
      this.#relay.say(event);
    };
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const bar = m.bar;
    const [normal, rebalance] = m.modes;
    return html`<mc-campaign-page
      .art=${m.art ? { ...m.art, cover: { x: 0.5, y: 0.2 } } : null}
      .heading=${bar.title}
      .backLabel=${bar.backLabel}
      .backGlyph=${bar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${this.#say({ type: "back" })}
    >
      <div class="body" style=${`--pane-ground:${m.paneGround}`}>
        <div class="choice">
          <h1>${m.heading.toLocaleUpperCase()}</h1>
          <p>${m.paragraphs.why}</p>
          <p>${m.paragraphs.unofficial}</p>
          <p class="strong">${m.paragraphs.cost}</p>
          <div class="modes" role="radiogroup" aria-label=${m.heading}>
            <mc-balanced-option .model=${normal} .event=${{ type: "mode", balanced: false }}></mc-balanced-option>
            <mc-balanced-option .model=${rebalance} .event=${{ type: "mode", balanced: true }}></mc-balanced-option>
          </div>
          <mc-button
            class="credit"
            kind="secondary"
            display
            row
            subtitle-label
            data-stop="credit"
            .label=${m.credit.line}
            .subtitle=${`${m.credit.link} ↗`}
            @mc-press=${this.#say({ type: "credit" })}
          ></mc-button>
        </div>
        <div class="pane">
          ${
            m.art
              ? html`<mc-picture-tile
                  class="pane-art"
                  .picture=${{ ...m.art, cover: { x: 0.5, y: 0.2 } }}
                  .frame=${0}
                ></mc-picture-tile>`
              : nothing
          }
          <mc-balanced-pane .model=${m.pane}></mc-balanced-pane>
        </div>
      </div>
      <div class="bar" slot="actions">
        <mc-hint-button
          class="cta"
          kind="primary"
          display
          row
          data-stop="cta"
          .label=${m.cta.label.toLocaleUpperCase()}
          chevron
          .glyph=${m.cta.glyph}
          @mc-press=${this.#say({ type: "continue" })}
        ></mc-hint-button>
      </div>
    </mc-campaign-page>`;
  }
}

if (!customElements.get("mc-balanced-page")) {
  customElements.define("mc-balanced-page", McBalancedPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-balanced-page": McBalancedPage;
  }
}
