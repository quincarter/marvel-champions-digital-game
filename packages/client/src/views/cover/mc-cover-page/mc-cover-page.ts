import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import "../../../components/cover/mc-cover-actions/mc-cover-actions.js";
import "../../../components/cover/mc-cover-title/mc-cover-title.js";
import { COVER_FEATURE } from "../../../components/cover/cover.feature.js";
import type { CoverEvent, CoverPageModel } from "../../../components/cover/cover.types.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { McCoverPageStyles } from "./mc-cover-page.styles.js";

/** The room the phone's chip leaves for the dark mode toggle that hangs at the top centre, beside Back. */
const TOGGLE_ROOM = 215;

/**
 * # Campaign Cover (page)
 * The box's own cover page as one element that only composes, each part once and placed by the page's grid: the picture
 * (the box's key art, or a pack campaign's first letter where it has none), Back, the yellow tagline tag (slotted into
 * the title, so a phone stacks it over the title), the box chip, the huge title, the blurb and the foot of buttons
 * (`mc-cover-actions`). A phone's chip gives way to the box code alone where the whole would reach under the dark mode
 * toggle. The scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-cover` (a `CoverEvent`); every
 * control is a `data-stop`.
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
      this.#measured = "";
      return;
    }
    // Measured once per chip text and width: the whole chip when it fits beside the toggle, else the code alone.
    const key = `${m.chip}|${this.clientWidth}`;
    if (key === this.#measured) return;
    this.#measured = key;
    // Measured once the stamp has drawn its label: before that it is 0 wide and a long chip (a run's house rules,
    // #1135) would read as fitting and sit across Back.
    const measure = async (): Promise<void> => {
      await this.updateComplete;
      const stamp = this.renderRoot.querySelector<HTMLElement & { updateComplete?: Promise<unknown> }>(".chip");
      await stamp?.updateComplete;
      if (stamp && stamp.offsetWidth > this.clientWidth - 16 - TOGGLE_ROOM) this.short = true;
    };
    if (this.short) this.short = false;
    void measure();
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const chip = m.phone && this.short ? m.chipShort : m.chip;
    return html`<div class="art">
        ${m.art ? html`<mc-picture-tile .picture=${{ ...m.art, cover: { x: 0.5, y: 0.1 }, fill: "var(--mc-fill-ink)" }} .frame=${0}></mc-picture-tile>` : m.glyph ? html`<span class="glyph" aria-hidden="true">${m.glyph}</span>` : nothing}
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
            ? html`<mc-campaign-status
                class="actions"
                kind="error"
                message=${m.error.message}
                retry-label=${m.error.retryLabel.toLocaleUpperCase()}
                @mc-campaign-retry=${(event: Event) => {
                  event.stopPropagation();
                  this.#relay.say({ type: "retry" });
                }}
              ></mc-campaign-status>`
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
