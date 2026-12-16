import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/briefing/mc-briefing-speech-bubble/mc-briefing-speech-bubble.js";
import "../../../components/campaign/mc-page-crop/mc-page-crop.js";
import "../../../components/finale/mc-finale-copy/mc-finale-copy.js";
import "../../../components/finale/mc-finale-grid/mc-finale-grid.js";
import "../../../components/finale/mc-finale-run/mc-finale-run.js";
import { FINALE_FEATURE } from "../../../components/finale/finale.feature.js";
import type { FinaleEvent, FinalePageModel } from "../../../components/finale/finale.types.js";
import { McFinalePageStyles } from "./mc-finale-page.styles.js";

/**
 * # Campaign Finale (page)
 * The campaign's last page, on the yellow with its ink dot grid, as one element that only composes. A plain box shows the comic grid
 * (`mc-finale-grid`) beside the copy column (`mc-finale-copy`, with the run panel `mc-finale-run` filling the room above it on a wide screen, or under the buttons on a phone or a spread); a page-based box shows its finale page full-bleed across the top (cropped to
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

  /**
   * The scroller the stick and the page keys move: the page, or on desktop and tablet, where the page fits and the run
   * panel scrolls inside itself (#1525), the panel, so its achievements are reachable without a mouse.
   */
  get scroller(): HTMLElement | null {
    const body = this.renderRoot.querySelector<HTMLElement>(".body");
    if (body && body.scrollHeight > body.clientHeight + 1) return body;
    const run = this.renderRoot.querySelector<HTMLElement>("mc-finale-run");
    return run && run.scrollHeight > run.clientHeight + 1 ? run : body;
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
        ${spread.credit ? html`<span class="credit">${spread.credit}</span>` : nothing}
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
      ${spread.credit ? html`<span class="credit on-page">${spread.credit}</span>` : nothing}
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="body">
      ${
        m.status
          ? html`<mc-campaign-status
              kind=${m.status.busy ? "loading" : "error"}
              .message=${m.status.message}
              .retryLabel=${m.status.retryLabel ?? ""}
              .backLabel=${m.status.backLabel}
              @mc-campaign-retry=${this.#say("retry")}
              @mc-campaign-back=${this.#say("back")}
            ></mc-campaign-status>`
          : html`${m.spread ? this.#spread(m.spread) : html`<mc-finale-grid class="grid" .model=${m.grid}></mc-finale-grid>`}
              <div class="column">
                <mc-finale-copy class="copy" ?phone=${m.phone} .model=${m.copy}></mc-finale-copy>
                ${m.run ? html`<mc-finale-run class="run" .model=${m.run}></mc-finale-run>` : nothing}
              </div>`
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
