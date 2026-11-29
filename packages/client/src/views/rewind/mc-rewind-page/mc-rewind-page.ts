import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/rewind/mc-rewind-photo/mc-rewind-photo.js";
import "../../../components/rewind/mc-rewind-sheet/mc-rewind-sheet.js";
import { REWIND_FEATURE } from "../../../components/rewind/rewind.feature.js";
import type { RewindEvent, RewindPageModel } from "../../../components/rewind/rewind.types.js";
import { McRewindPageStyles } from "./mc-rewind-page.styles.js";

/**
 * # Campaign Rewind (page)
 * The villain's taunt after a lost issue and the ways forward, as one element that only composes: the dark ground with its dot grid and the
 * box art faded across it, the photo torn from the log (`mc-rewind-photo`) and the sheet of words and buttons (`mc-rewind-sheet`), side by side
 * wide and stacked on a phone (where the page scrolls). While the run loads, or when it cannot be read, one message with Try again and Back to
 * the saga takes their place. The scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-rewind` (a `RewindEvent`); every control is
 * a `data-stop`.
 *
 * @element mc-rewind-page
 * @prop model - `RewindPageModel`.
 * @attr phone - Set from the model: stacked, tighter gutters.
 * @fires mc-rewind - `RewindEvent`.
 */
export class McRewindPage extends LitElement {
  static override styles = [ThemeStyles, McRewindPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: RewindPageModel | null;
  declare phone: boolean;
  readonly #relay = new FeatureRelay<RewindEvent>(this, REWIND_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  /** The scroller the stick and the page keys move. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  #say(type: RewindEvent["type"]) {
    return (event: Event): void => {
      event.stopPropagation();
      this.#relay.say({ type });
    };
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`${
        m.art
          ? html`<mc-picture-tile
              class="page-art"
              .picture=${{ ...m.art, cover: { x: 0.5, y: 0.2 } }}
              .frame=${0}
            ></mc-picture-tile>`
          : nothing
      }
      <div class="body">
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
            : html`<mc-rewind-photo class="photo" .model=${m.photo}></mc-rewind-photo>
                <mc-rewind-sheet class="sheet" .model=${m.sheet}></mc-rewind-sheet>`
        }
      </div>`;
  }
}

if (!customElements.get("mc-rewind-page")) {
  customElements.define("mc-rewind-page", McRewindPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-rewind-page": McRewindPage;
  }
}
