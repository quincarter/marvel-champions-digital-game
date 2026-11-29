import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/cover/mc-cover-actions/mc-cover-actions.js";
import "../../../components/cover/mc-cover-title/mc-cover-title.js";
import { COVER_FEATURE } from "../../../components/cover/cover.feature.js";
import type { CoverEvent, CoverPageModel } from "../../../components/cover/cover.types.js";
import { McCoverPageStyles } from "./mc-cover-page.styles.js";

/** The room the phone's chip leaves for the dark mode toggle that hangs at the top centre, beside Back. */
const TOGGLE_ROOM = 215;

/**
 * # Campaign Cover (page)
 * The box's own cover page as one element that only composes, each part once and placed by the page's grid: the picture (the box's key
 * art), Back, the yellow tagline tag (slotted into the title, so a phone stacks it over the title), the box chip, the huge title, the
 * blurb and the foot of buttons (`mc-cover-actions`). A phone's chip gives way to the box code alone where the whole would reach under the
 * dark mode toggle. The scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-cover` (a `CoverEvent`); every control is a
 * `data-stop`.
 *
 * @element mc-cover-page
 * @prop model - `CoverPageModel`.
 * @attr phone - Set from the model: the phone arrangement.
 * @fires mc-cover - `CoverEvent`.
 */
export class McCoverPage extends LitElement {
  static override styles = [ThemeStyles, McCoverPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
    short: { state: true },
  };

  declare model: CoverPageModel | null;
  declare phone: boolean;
  /** The phone's chip is too wide for its room: the box code alone. */
  declare short: boolean;
  readonly #relay = new FeatureRelay<CoverEvent>(this, COVER_FEATURE);
  #measured = "";

  constructor() {
    super();
    this.model = null;
    this.phone = false;
    this.short = false;
  }

  /** The scroller the stick and the page keys move: the page itself. */
  get scroller(): HTMLElement {
    return this;
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  protected override updated(): void {
    const m = this.model;
    const chip = this.renderRoot.querySelector<HTMLElement>(".chip");
    if (!m || !m.phone || !chip) {
      if (this.short) this.short = false;
      return;
    }
    // Measured once per chip text and width: the whole chip when it fits beside the toggle, else the code alone.
    const key = `${m.chip}|${this.clientWidth}`;
    if (key === this.#measured) return;
    this.#measured = key;
    const fitsWhole = (): boolean => chip.offsetWidth <= this.clientWidth - 16 - TOGGLE_ROOM;
    if (this.short) {
      this.short = false;
      void this.updateComplete.then(() => {
        if (!fitsWhole()) this.short = true;
      });
    } else if (!fitsWhole()) this.short = true;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const chip = m.phone && this.short ? m.chipShort : m.chip;
    return html`<div class="art">
        ${m.art ? html`<mc-picture-tile .picture=${{ ...m.art, cover: { x: 0.5, y: 0.1 }, fill: "var(--mc-fill-ink)" }} .frame=${0}></mc-picture-tile>` : nothing}
      </div>
      <mc-hint-button
        class="back"
        kind="onInk"
        display
        hug
        data-stop="back"
        .label=${m.backLabel}
        .glyph=${m.backGlyph}
        @mc-press=${(event: Event) => {
          event.stopPropagation();
          this.#relay.say({ type: "back" });
        }}
      ></mc-hint-button>
      <mc-stamp class="chip" tone="outline" label=${chip.toLocaleUpperCase()}></mc-stamp>
      <mc-cover-title class="title" .name=${m.name} .size=${m.titleSize}>
        <mc-stamp slot="tag" class="tag" tone="caution" label=${m.tagline}></mc-stamp>
      </mc-cover-title>
      <p class="blurb">${m.blurb}</p>
      ${
        m.actions
          ? html`<mc-cover-actions class="actions" .model=${m.actions}></mc-cover-actions>`
          : m.error
            ? html`<div class="actions failed" role="alert">
                <p>${m.error.message}</p>
                <mc-button
                  kind="primary"
                  display
                  data-stop="retry"
                  .label=${m.error.retryLabel.toLocaleUpperCase()}
                  @mc-press=${(event: Event) => {
                    event.stopPropagation();
                    this.#relay.say({ type: "retry" });
                  }}
                ></mc-button>
              </div>`
            : nothing
      }`;
  }
}

if (!customElements.get("mc-cover-page")) {
  customElements.define("mc-cover-page", McCoverPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-cover-page": McCoverPage;
  }
}
