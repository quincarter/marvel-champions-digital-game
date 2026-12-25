import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { EntranceController } from "../../../components/campaign/shared/entrance.controller.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/rewind/mc-rewind-photo/mc-rewind-photo.js";
import "../../../components/rewind/mc-rewind-tear/mc-rewind-tear.js";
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
 * @attr entering - While the page arrives (`tear` right after a loss, else `back`), set by the entrance.
 * @attr lost - Right after a loss: the art behind is in black and white.
 * @fires mc-rewind - `RewindEvent`.
 * @fires mc-rewind-rendered - The page is in its final place after the entrance.
 */
export class McRewindPage extends LitElement {
  static override styles = [ThemeStyles, McRewindPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
    lost: { type: Boolean, reflect: true },
  };

  declare model: RewindPageModel | null;
  declare phone: boolean;
  declare lost: boolean;
  readonly #entrance = new EntranceController(this, {
    durationMs: 1100,
    onDone: () => this.dispatchEvent(new Event("mc-rewind-rendered")),
  });
  readonly #relay = new FeatureRelay<RewindEvent>(this, REWIND_FEATURE);

  constructor() {
    super();
    this.model = null;
    this.phone = false;
    this.lost = false;
  }

  /** The tear covers the page, or the press that ended it is still down: no control takes a key or pad press yet. */
  get covered(): boolean {
    return this.lost && this.#entrance.holdsPress;
  }

  /** The scroller the stick and the page keys move. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".body");
  }

  protected override willUpdate(): void {
    const m = this.model;
    this.phone = m?.phone ?? false;
    this.lost = m?.tear != null;
    // Before the render, so the first frame already starts from the beginning; one entrance for the visit, whichever it
    // is.
    if (m?.sheet)
      this.#entrance.play(
        m.reducedMotion ?? false,
        undefined,
        m.tear ? { name: "tear", durationMs: 2100 } : { name: "back" },
      );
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
            ? html`<mc-campaign-status
                kind=${m.status.busy ? "loading" : "error"}
                .message=${m.status.message}
                .retryLabel=${m.status.retryLabel ?? ""}
                .backLabel=${m.status.backLabel}
                @mc-campaign-retry=${this.#say("retry")}
                @mc-campaign-back=${this.#say("back")}
              ></mc-campaign-status>`
            : html`<mc-rewind-photo class="photo" .model=${m.photo}></mc-rewind-photo>
                <mc-rewind-sheet class="sheet" .model=${m.sheet}></mc-rewind-sheet>`
        }
      </div>
      ${m.tear ? html`<mc-rewind-tear .model=${m.tear}></mc-rewind-tear>` : nothing}`;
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
