import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { McStatsHistogramStyles } from "./mc-stats-histogram.styles.js";
import type { McStatsHistogramProps, StatsMoreModel } from "./mc-stats-histogram.types.js";

/** Raised when the popup is dismissed (the Close button, a tap on the scrim). */
export const STATS_MORE_CLOSE = "mc-stats-more-close";

/**
 * # Stats histogram
 * The "Show more" popup of a card strip (#1135): an `mc-dialog` over the page listing every card of the strip's list in its own order (most played first, or least first for "Rarely played"),
 * each as its picture (a mouse over it opens the card hover), its name, its figure and a bar as long as the figure
 * is against the list's largest. The figure is written beside every bar, so the length is never the only way to read it.
 * Close is the one footer stop, `more:close`.
 *
 * @element mc-stats-histogram
 * @prop more - The list (`StatsMoreModel`).
 * @fires mc-stats-more-close - Close, or a tap on the scrim.
 */
export class McStatsHistogram extends LitElement implements McStatsHistogramProps {
  static override styles = McStatsHistogramStyles;

  static override properties: PropertyDeclarations = { more: { attribute: false } };

  declare more: StatsMoreModel | null;

  constructor() {
    super();
    this.more = null;
  }

  /** The dialog's scrolling body: the pad's stick and paging move it. */
  get scroller(): HTMLElement | null {
    return (
      this.renderRoot.querySelector<HTMLElement & { scroller?: HTMLElement | null }>("mc-dialog")?.scroller ?? null
    );
  }

  #close = (event: Event): void => {
    event.stopPropagation();
    this.dispatchEvent(new CustomEvent(STATS_MORE_CLOSE, { bubbles: true, composed: true }));
  };

  override render() {
    const more = this.more;
    if (!more) return nothing;
    return html`<mc-dialog .heading=${more.title} .width=${560} tall @mc-dialog-dismiss=${this.#close}>
      <ul class="rows" aria-label=${more.summary}>
        ${repeat(
          more.entries,
          (entry) => entry.key,
          (entry) =>
            html`<li class="row">
              <mc-picture-tile
                class="thumb"
                card-id=${entry.cardId}
                .cardFace=${entry.face}
                .picture=${entry.picture ?? { src: null }}
                ground="parchment"
              ></mc-picture-tile>
              <div class="main">
                <span class="label" title=${entry.label}>${entry.label}</span>
                <span class="value">${entry.value}</span>
                <div class="track"><div class="bar" style=${`--ratio:${entry.ratio}`}></div></div>
                ${entry.detail ? html`<span class="detail">${entry.detail}</span>` : nothing}
              </div>
            </li>`,
        )}
      </ul>
      <div class="fade" aria-hidden="true"></div>
      <div slot="footer" class="footer">
        <mc-button kind="secondary" data-stop="more:close" .label=${more.close} @mc-press=${this.#close}></mc-button>
      </div>
    </mc-dialog>`;
  }
}
