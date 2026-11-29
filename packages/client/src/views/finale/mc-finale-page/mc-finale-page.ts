import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/briefing/mc-briefing-speech-bubble/mc-briefing-speech-bubble.js";
import "../../../components/campaign/mc-page-crop/mc-page-crop.js";
import "../../../components/finale/mc-finale-copy/mc-finale-copy.js";
import "../../../components/finale/mc-finale-grid/mc-finale-grid.js";
import { FINALE_FEATURE } from "../../../components/finale/finale.feature.js";
import type { FinaleEvent, FinalePageModel } from "../../../components/finale/finale.types.js";
import { McFinalePageStyles } from "./mc-finale-page.styles.js";

/**
 * # Campaign Finale (page)
 * The campaign's last page, on the yellow with its ink dot grid, as one element that only composes. A plain box shows the comic grid
 * (`mc-finale-grid`) beside the copy column (`mc-finale-copy`); a page-based box shows its finale page full-bleed across the top (cropped to
 * fill under the lead hero's bubble, or a lettered page fitted whole that opens the comic reader when pressed) and the copy band under it.
 * A phone stacks the parts and scrolls. While the run loads, or when it cannot be read, one message with Try again and Back to the saga takes
 * their place. The scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-finale` (a `FinaleEvent`); every control is a `data-stop`.
 *
 * @element mc-finale-page
 * @prop model - `FinalePageModel`.
 * @attr phone - Set from the model: stacked, scrolling.
 * @attr spread - Set from the model: a page spread instead of the grid.
 * @fires mc-finale - `FinaleEvent`.
 */
export class McFinalePage extends LitElement {
  static override styles = [ThemeStyles, McFinalePageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
    spread: { type: Boolean, reflect: true },
  };

  declare model: FinalePageModel | null;
  declare phone: boolean;
  declare spread: boolean;
  readonly #relay = new FeatureRelay<FinaleEvent>(this, FINALE_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.phone = false;
    this.spread = false;
  }

  /** The scroller the stick and the page keys move. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
    this.spread = this.model?.spread != null;
  }

  #say(type: FinaleEvent["type"]) {
    return (event: Event): void => {
      event.stopPropagation();
      this.#relay.say({ type });
    };
  }

  #spread(spread: NonNullable<FinalePageModel["spread"]>) {
    if (spread.kind === "lettered") {
      return html`<button type="button" class="spread lettered" data-stop="page" @click=${this.#say("page")}>
        <span class="page">
          <img alt=${spread.label} src=${spread.src} />
        </span>
        <span class="hint">${spread.hint.toLocaleUpperCase()}</span>
      </button>`;
    }
    return html`<div class="spread">
      <mc-page-crop .src=${spread.src} .crop=${spread.crop}></mc-page-crop>
      ${
        spread.bubble && spread.bubble.line
          ? html`<mc-briefing-speech-bubble
              class="bubble"
              text=${spread.bubble.line}
              speaker=${spread.bubble.speaker}
            ></mc-briefing-speech-bubble>`
          : nothing
      }
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="body">
      ${
        m.status
          ? html`<div class="status">
              <p role=${m.status.busy ? "status" : "alert"}>${m.status.message}</p>
              ${
                m.status.retryLabel
                  ? html`<mc-button
                      kind="primary"
                      display
                      data-stop="retry"
                      .label=${m.status.retryLabel.toLocaleUpperCase()}
                      @mc-press=${this.#say("retry")}
                    ></mc-button>`
                  : nothing
              }
              <mc-button
                kind="onInk"
                display
                data-stop="back"
                .label=${m.status.backLabel.toLocaleUpperCase()}
                @mc-press=${this.#say("back")}
              ></mc-button>
            </div>`
          : html`${m.spread ? this.#spread(m.spread) : html`<mc-finale-grid class="grid" .model=${m.grid}></mc-finale-grid>`}
              <mc-finale-copy class="copy" ?phone=${m.phone} .model=${m.copy}></mc-finale-copy>`
      }
    </div>`;
  }
}

if (!customElements.get("mc-finale-page")) {
  customElements.define("mc-finale-page", McFinalePage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-finale-page": McFinalePage;
  }
}
