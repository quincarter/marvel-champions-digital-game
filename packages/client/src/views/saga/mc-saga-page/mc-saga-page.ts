import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { ThemeStyles } from "@mc/ui";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { scrollerHolding } from "../../../dom/scroll-target.js";
import "../../../components/saga/mc-saga-actions/mc-saga-actions.js";
import "../../../components/saga/mc-saga-art/mc-saga-art.js";
import "../../../components/saga/mc-saga-card/mc-saga-card.js";
import "../../../components/saga/mc-saga-cta/mc-saga-cta.js";
import "../../../components/saga/mc-saga-head/mc-saga-head.js";
import "../../../components/saga/mc-saga-volumes/mc-saga-volumes.js";
import "../../../components/campaign/mc-campaign-pips/mc-campaign-pips.js";
import { SAGA_FEATURE } from "../../../components/saga/saga.feature.js";
import type { SagaEvent } from "../../../components/saga/saga.types.js";
import type { McSagaVolumes } from "../../../components/saga/mc-saga-volumes/McSagaVolumes.js";
import "../../../components/campaign/mc-campaign-page/mc-campaign-page.js";
import "../../../components/campaign/mc-campaign-status/mc-campaign-status.js";
import { SagaResponsive } from "../responsive.styles.js";
import { McSagaPageStyles } from "./mc-saga-page.styles.js";
import type { SagaPageModel } from "./mc-saga-page.types.js";

/** Where the art has got to for a scroll of `top` over a range of `range`: ease-out fade and shrink, a linear half-speed move. */
export function artFrameOf(
  top: number,
  range: number,
  reduced: boolean,
): { opacity: string; scale: string; translate: string } {
  const p = range <= 0 ? 1 : Math.min(1, Math.max(0, top / range));
  const eased = 1 - (1 - p) * (1 - p);
  return {
    opacity: String(1 - eased),
    scale: reduced ? "" : String(1 - 0.1 * eased),
    translate: reduced ? "" : `0 ${p * range * 0.5}px`,
  };
}

/**
 * # Campaign Saga (page)
 * The whole screen as one element that only composes sections: the ink top bar, then either the featured card beside the shelf of
 * volumes (a wide screen) or, on a phone and an upright tablet, one page that scrolls as a whole: the featured art on top, which
 * fades, shrinks and moves away at half the scroll's speed, the card's head and its two buttons pinned under the bar, the rest of the
 * card, then ALL VOLUMES with its tiles / rows switch and every volume; the one big button stays in the ink action bar. Where the
 * browser cannot link animations to scroll, the same values are set from the page's scroll; with reduced motion the art only fades.
 * The scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-saga` (a `SagaEvent`); every control is a `data-stop`.
 *
 * @element mc-saga-page
 * @prop model - `SagaPageModel`.
 * @attr phone - Set from the model: tighter gutters.
 * @fires mc-saga - `SagaEvent`, from any section.
 */
export class McSagaPage extends LitElement {
  static override styles = [ThemeStyles, SagaResponsive, McSagaPageStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
    fallback: { type: Boolean, reflect: true },
  };

  declare model: SagaPageModel | null;
  declare phone: boolean;
  declare fallback: boolean;
  readonly #relay = new FeatureRelay<SagaEvent>(this, SAGA_FEATURE);
  #frame = 0;
  /** What the pinned-card observer watches now: it is rebuilt only when that part changes. */
  #pinned: HTMLElement | null = null;
  #pinnedWatch: ResizeObserver | null = null;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
    // Animations linked to scroll are missing in iOS and Linux WebKit.
    this.fallback = typeof CSS !== "undefined" && !CSS.supports("animation-timeline", "scroll()");
  }

  /** The scrolling parts: the stacked page, and the wide shelf's list. */
  get scrollers(): HTMLElement[] {
    const root = this.renderRoot;
    return [
      root.querySelector<HTMLElement>(".page"),
      root.querySelector<McSagaVolumes>("mc-saga-volumes")?.scroller ?? null,
    ].filter((part): part is HTMLElement => part !== null);
  }

  /** The first scroller (what the stick moves with nothing focused). */
  get scroller(): HTMLElement | null {
    return this.scrollers[0] ?? null;
  }

  /** The scroller that holds `target` (the control the focus route is on), else the first. */
  scrollerFor(target: Element | null): HTMLElement | null {
    return scrollerHolding(target, this.scrollers);
  }

  override disconnectedCallback(): void {
    this.#stopWatching();
    super.disconnectedCallback();
  }

  protected override willUpdate(): void {
    this.phone = this.model?.phone ?? false;
  }

  protected override updated(_changed: PropertyValues): void {
    // A focused row scrolls into view below the pinned card, not under it.
    const page = this.renderRoot.querySelector<HTMLElement>(".page");
    const pinned = this.renderRoot.querySelector<HTMLElement>(".pinned");
    if (!page || !pinned) {
      this.#stopWatching();
      return;
    }
    const place = (): void => void (page.style.scrollPaddingTop = `${pinned.offsetHeight}px`);
    place();
    if (pinned !== this.#pinned && typeof ResizeObserver !== "undefined") {
      this.#pinnedWatch?.disconnect();
      this.#pinnedWatch = new ResizeObserver(place);
      this.#pinnedWatch.observe(pinned);
      this.#pinned = pinned;
    }
    // Where the browser cannot link animations to scroll, the art takes its place from the page's scroll event (bound in the
    // template, so Lit removes it with the page); the first frame is painted here.
    if (this.fallback) this.#paintArt(page);
  }

  /** Drops the observer and the frame still waiting: the page is gone, or this element left the document. */
  #stopWatching(): void {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#pinnedWatch?.disconnect();
    this.#pinnedWatch = null;
    this.#pinned = null;
  }

  /** The scroll event of the stacked page, where animations are not linked to scroll: one paint a frame. */
  readonly #onScroll = (event: Event): void => {
    if (!this.fallback) return;
    const page = event.currentTarget as HTMLElement;
    cancelAnimationFrame(this.#frame);
    this.#frame = requestAnimationFrame(() => {
      // The page this frame was asked for may have gone (a layout change): paint only the current one.
      if (page.isConnected && page === this.renderRoot.querySelector(".page")) this.#paintArt(page);
    });
  };

  #paintArt(page: HTMLElement): void {
    const art = this.renderRoot.querySelector<HTMLElement>(".art-wrap");
    if (!art) return;
    const reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = artFrameOf(page.scrollTop, art.offsetHeight, reduced);
    art.style.opacity = frame.opacity;
    art.style.scale = frame.scale;
    art.style.translate = frame.translate;
  }

  #toggle(m: SagaPageModel) {
    return m.toggle
      ? html`<mc-button
          class="toggle"
          kind="secondary"
          data-stop="volumes-view"
          .label=${m.toggle.label}
          @mc-press=${(event: Event) => {
            event.stopPropagation();
            this.#relay.say({ type: "toggle-view" });
          }}
        ></mc-button>`
      : nothing;
  }

  #stacked(m: SagaPageModel) {
    const f = m.featured;
    return html`<div class="body">
        <div class="page" data-part="saga-volumes" @scroll=${this.#onScroll}>
          <div class="art-wrap" data-part="saga-art"><mc-saga-art compact .model=${f.art}></mc-saga-art></div>
          <div class="pinned" data-part="saga-pinned">
            <mc-saga-head compact .model=${f.head}></mc-saga-head>
            <mc-saga-actions compact .alts=${f.alts}></mc-saga-actions>
          </div>
          ${
            f.sub || (f.alts.length > 0 && f.foot)
              ? html`<div class="tail">
                  ${f.sub ? html`<p class="sub">${f.sub}</p>` : nothing}
                  ${f.alts.length > 0 && f.foot ? html`<p class="foot">${f.foot}</p>` : nothing}
                </div>`
              : nothing
          }
          <section class="shelf">
            <div class="heading">
              <mc-section-header label=${m.allVolumes} .size=${14}></mc-section-header>
              ${this.#toggle(m)}
            </div>
            <mc-saga-volumes inline .model=${m.volumes}></mc-saga-volumes>
          </section>
        </div>
      </div>
      ${m.error ? html`<p class="error" role="alert">${m.error}</p>` : nothing}`;
  }

  #wide(m: SagaPageModel) {
    return html`<div class="wide">
      <mc-saga-card .model=${m.featured}></mc-saga-card>
      <section class="shelf-col">
        <mc-section-header label=${m.allVolumes} .size=${18}></mc-section-header>
        <mc-saga-volumes .model=${m.volumes}></mc-saga-volumes>
        <p class="note">${m.note}</p>
      </section>
    </div>`;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const bar = m.topBar;
    return html`<mc-campaign-page
      .heading=${bar.title}
      .right=${bar.right}
      .backLabel=${bar.backLabel}
      .backName=${bar.backName}
      .backGlyph=${bar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${(event: Event) => {
        event.stopPropagation();
        this.#relay.say({ type: "back" });
      }}
      @mc-campaign-retry=${(event: Event) => {
        event.stopPropagation();
        this.#relay.say({ type: "retry" });
      }}
    >
      ${
        m.failed
          ? html`<mc-campaign-status
              kind="error"
              message=${m.failed.message}
              retry-label=${m.failed.retryLabel.toLocaleUpperCase()}
            ></mc-campaign-status>`
          : m.stacked
            ? this.#stacked(m)
            : html`<div class="body">${this.#wide(m)}</div>
                ${m.error ? html`<p class="error" role="alert">${m.error}</p>` : nothing}`
      }
      ${
        !m.failed && m.stacked
          ? html`<div slot="actions" class="bar"><mc-saga-cta .model=${m.featured.cta} .size=${18}></mc-saga-cta></div>`
          : nothing
      }
    </mc-campaign-page>`;
  }
}

if (!customElements.get("mc-saga-page")) {
  customElements.define("mc-saga-page", McSagaPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-saga-page": McSagaPage;
  }
}
