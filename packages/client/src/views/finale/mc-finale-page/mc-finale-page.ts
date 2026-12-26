import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { momentTemplate } from "../../../components/campaign/moments/moment-template.js";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { watchScreen, type ScreenWatch } from "../../../dom/screen-watch.js";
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
 * A box with a signature moment (#1682) shows it compact above the run panel, the two in one scroller (a bottom fade
 * while there is more), with the headline on one line under them; a phone puts it after the comic, before the headline,
 * and a phone held sideways leads with it, so its entrance is seen.
 * A phone stacks the parts and scrolls. While the run loads, or when it cannot be read, one message with Try again and Back to the saga takes
 * their place. The scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-finale` (a `FinaleEvent`); every control is a `data-stop`.
 *
 * @element mc-finale-page
 * @prop model - `FinalePageModel`.
 * @attr phone - Set from the model: stacked, scrolling.
 * @attr spread - A page spread instead of the grid; with a moment on a wide screen the spread stands where the grid does.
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
  /** A screen as short as a phone held sideways. */
  #short: ScreenWatch | null = null;
  /** Watches the moment's scroller and what stands in it, which grow after this element has rendered. */
  readonly #resize = new ResizeObserver(() => this.#measure());

  constructor() {
    super();
    this.model = null;
    this.phone = false;
    this.spread = false;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#short = watchScreen(
      this,
      (screen) => screen.height <= 500,
      () => this.requestUpdate(),
    );
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#short?.stop();
    this.#short = null;
    this.#resize.disconnect();
  }

  /** Marks the moment's scroller while there is more below (1px slack for fractional sizes). */
  #measure(): void {
    const tale = this.renderRoot.querySelector<HTMLElement>(".tale");
    tale?.toggleAttribute("data-more", tale.scrollTop + tale.clientHeight < tale.scrollHeight - 1);
  }

  protected override updated(): void {
    this.#resize.disconnect();
    const tale = this.renderRoot.querySelector(".tale");
    if (!tale) return;
    for (const box of [tale, ...tale.children]) this.#resize.observe(box);
    this.#measure();
  }

  /**
   * The scroller the stick and the page keys move: the page, or on desktop and tablet, where the page fits and the run
   * panel scrolls inside itself (#1525), the panel, so its achievements are reachable without a mouse.
   */
  get scroller(): HTMLElement | null {
    const body = this.renderRoot.querySelector<HTMLElement>(".body");
    if (body && body.scrollHeight > body.clientHeight + 1) return body;
    const overflows = (selector: string): HTMLElement | null => {
      const box = this.renderRoot.querySelector<HTMLElement>(selector);
      return box && box.scrollHeight > box.clientHeight + 1 ? box : null;
    };
    // With a moment the run panel never scrolls by itself: the two share `.tale`.
    return overflows(".tale") ?? overflows(".column > mc-finale-run") ?? body;
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
    // Beside a moment a wide screen gives the page spread the grid's place, so the two summaries have their own column.
    this.spread = this.model?.spread != null && (this.phone || !this.model.moment);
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

  /**
   * The copy and its buttons, with the moment and the run panel. The DOM order is the order on screen: a wide screen
   * stands the moment and the run panel above the copy; a phone, which scrolls, puts the moment before the title, right
   * after the comic (`leads`: before the comic instead), and the run panel under the buttons.
   */
  #column(m: FinalePageModel, leads: boolean) {
    const compact = !m.phone && m.moment != null;
    const copy = html`<mc-finale-copy
      class="copy"
      ?phone=${m.phone}
      ?compact=${compact}
      .model=${m.copy}
    ></mc-finale-copy>`;
    const run = m.run ? html`<mc-finale-run class="run" .model=${m.run}></mc-finale-run>` : nothing;
    if (!m.moment || leads) return html`<div class="column">${copy}${run}</div>`;
    const moment = momentTemplate(m.moment, { compact });
    if (m.phone) return html`<div class="column">${moment}${copy}${run}</div>`;
    return html`<div class="column">
      <div class="tale" @scroll=${this.#measure}>${moment}${run}</div>
      ${copy}
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const leads = m.phone && m.moment != null && this.#short?.matches === true;
    return html`<div class="body ${m.moment ? "with-moment" : ""}">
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
          : html`${leads ? html`<div class="lead">${momentTemplate(m.moment)}</div>` : nothing}
            ${m.spread ? this.#spread(m.spread) : html`<mc-finale-grid class="grid" .model=${m.grid}></mc-finale-grid>`}
            ${this.#column(m, leads)}`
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
