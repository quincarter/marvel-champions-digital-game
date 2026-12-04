import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import "../mc-deck-row/mc-deck-row.js";
import "../mc-empty-state/mc-empty-state.js";
import "../mc-picture-card/mc-picture-card.js";
import type { DeckOpenDetail, DeckPickDetail } from "../mc-deck-row/mc-deck-row.types.js";
import { McDeckGridStyles } from "./mc-deck-grid.styles.js";
import type { DeckGridItem, DeckGridModel } from "./mc-deck-grid.types.js";

/** A tile's picture is this share of its width tall; the words under it take `--mc-tile-words`. */
const ART_RATIO = 0.66;

/**
 * # Deck grid
 * A list of decks the player browses and picks from, as a grid of picture cards or a column of `mc-deck-row`s, scrolling in
 * its own box. Layout is CSS: the grid packs as many tiles of at least `model.minTile` px as fit, and a tile's picture is
 * a share of its width, so nothing here measures. A tap on a tile or a row raises `mc-activate` with `open:<id>`; a row's
 * Pick button raises it with `pick:<id>` (`disabled` in the detail while it is dimmed: a dimmed Pick still raises, so the
 * screen can say why). A swipe's lift raises neither. Focus stops: `deck:<id>` (tile or row) and, in a row, `pick:<id>`. The
 * hero pictures raise the card hover and Inspect events (`watchCard`).
 *
 * @element mc-deck-grid
 * @fires mc-activate - `detail.key`, and `detail.disabled` for a dimmed Pick.
 */
export class McDeckGrid extends LitElement {
  static override styles = [ThemeStyles, McDeckGridStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: DeckGridModel;

  constructor() {
    super();
    this.model = { mode: "grid", minTile: 176, items: [], emptyText: null, loading: false };
  }

  /** The element that scrolls. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector(".scroller");
  }

  #say(event: Event, key: string, disabled = false): void {
    event.stopPropagation();
    this.dispatchEvent(
      new CustomEvent("mc-activate", {
        detail: disabled ? { key, disabled } : { key },
        bubbles: true,
        composed: true,
      }),
    );
  }

  #tile(item: DeckGridItem) {
    return html`<div class="cell">
      <mc-picture-card
        paper
        style=${`height:calc(100cqw * ${ART_RATIO} + var(--mc-tile-words, 66px))`}
        .picture=${item.picture}
        .lines=${item.lines}
        .stripe=${item.stripe}
        .artRatio=${ART_RATIO}
        .heavy=${item.heavy}
        .label=${item.lines[0]?.text ?? ""}
        card-id=${item.cardId}
        .cardFace=${item.identityPrinting ? { kind: "hero", printing: item.identityPrinting } : { kind: "hero" }}
        stop-key=${`deck:${item.id}`}
        activate-key=${`open:${item.id}`}
        @mc-activate=${(event: Event) => this.#say(event, `open:${item.id}`)}
      ></mc-picture-card>
    </div>`;
  }

  #row(item: DeckGridItem) {
    if (!item.row) return nothing;
    return html`<mc-deck-row
      .model=${item.row}
      @mc-deck-open=${(event: CustomEvent<DeckOpenDetail>) => this.#say(event, `open:${event.detail.deckId}`)}
      @mc-deck-pick=${(event: CustomEvent<DeckPickDetail>) =>
        this.#say(event, `pick:${event.detail.deckId}`, event.detail.disabled === true)}
    ></mc-deck-row>`;
  }

  override render() {
    const { mode, minTile, items, emptyText, loading } = this.model;
    const body =
      emptyText !== null
        ? html`<mc-empty-state .message=${emptyText} ?dim=${loading}></mc-empty-state>`
        : mode === "grid"
          ? html`<div class="grid" style=${`--mc-min-tile:${minTile}px`}>
              ${repeat(
                items,
                (item) => item.id,
                (item) => this.#tile(item),
              )}
            </div>`
          : html`<div class="rows">
              ${repeat(
                items,
                (item) => item.id,
                (item) => this.#row(item),
              )}
            </div>`;
    return html`<div class="scroller">${body}</div>`;
  }
}
