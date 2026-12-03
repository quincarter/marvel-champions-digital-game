import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { McMeasuredList, MeasuredItemAt, MeasuredLayout } from "@mc/ui";
import { POOL_GRID_GAP, poolGridGeometry, type PoolGridGeometry } from "../../../view/deck-pool-grid.js";
import type { DecksPoolCard } from "../decks.types.js";
import { McDecksPoolGridStyles } from "./mc-decks-pool-grid.styles.js";

/**
 * # Pool grid
 * The card pool's cards in a grid that scrolls natively and draws only the rows near its window (a hero's pool is hundreds of
 * scans). It is a thin consumer of `mc-measured-list` (the deck builder's pool is the same one): this turns the pane's width
 * into columns (`poolGridGeometry`, with the settings' card size) and a card into a cell keyed by its card id. The list
 * measures, windows, keeps each card's own control through a model update, and keeps a valid window when a filter shrinks the
 * pool under a deep scroll. A cell is asked for (`cardAt`) only while its row is in the window. A tap on a cell raises
 * `card`; the picture raises the card hover and Inspect events.
 *
 * The scene makes one focus stop per card (`pool-card:<id>`) from `cellRect(index)` and `scrollToIndex(index)`, so the pad
 * reaches a card whose row is not drawn yet.
 *
 * @element mc-decks-pool-grid
 * @prop count - How many cards.
 * @prop cardAt - One card, by index.
 * @prop cardScale - The settings' card size factor (1).
 * @prop topKey - A changed value scrolls to the top (a new search, filter or deck).
 * @prop version - A changed value draws every cell again (a language, a shown card).
 * @fires mc-decks - `{ type: "card", cardId, via: "press" }`.
 */
export class McDecksPoolGrid extends LitElement {
  static override styles = [McDecksPoolGridStyles];

  static override properties: PropertyDeclarations = {
    count: { type: Number },
    cardAt: { attribute: false },
    cardScale: { type: Number },
    topKey: { type: Number },
    version: { type: String },
  };

  declare count: number;
  declare cardAt: (index: number) => DecksPoolCard;
  declare cardScale: number;
  declare topKey: number;
  declare version: string;

  constructor() {
    super();
    this.count = 0;
    this.cardAt = () => {
      throw new Error("mc-decks-pool-grid: no cardAt");
    };
    this.cardScale = 1;
    this.topKey = 0;
    this.version = "";
  }

  get #list(): McMeasuredList | null {
    return this.renderRoot.querySelector<McMeasuredList>("mc-measured-list");
  }

  /** The windowed list: the pool's native scroller (what the pad's stick and paging move). */
  get scroller() {
    return this.#list?.scroller ?? null;
  }

  /** The grid's geometry now, or null until the list has a width. */
  get geometry(): PoolGridGeometry | null {
    const width = this.#list?.width ?? 0;
    return width > 0 ? poolGridGeometry(width, this.count, false, this.cardScale) : null;
  }

  /** Card `index`'s cell as the screen shows it now (the scroll applied), in viewport pixels. */
  cellRect(index: number): DOMRect {
    const box = this.geometry ? this.#list?.rectOfIndex(index) : null;
    return box ? new DOMRect(box.x, box.y, box.width, box.height) : this.getBoundingClientRect();
  }

  /** Scrolls card `index`'s row into view, as a pad focus does. */
  scrollToIndex(index: number): void {
    this.#list?.scrollToIndex(index);
  }

  /** How a width of the pane becomes columns, and the sizes the cells read. */
  readonly #layout = (width: number): MeasuredLayout => {
    const { columns, cellWidth, artHeight, captionHeight, cellHeight } = poolGridGeometry(
      width,
      this.count,
      false,
      this.cardScale,
    );
    return {
      columns,
      rowHeight: cellHeight + POOL_GRID_GAP,
      rowGap: POOL_GRID_GAP,
      columnGap: POOL_GRID_GAP,
      vars: {
        "--cell-width": `${cellWidth}px`,
        "--art-height": `${artHeight}px`,
        "--caption-height": `${captionHeight}px`,
      },
    };
  };

  /** One cell, keyed by its card id (not its place), so a card keeps its own control as the list changes. */
  readonly #item: MeasuredItemAt = (index) => {
    const card = this.cardAt(index);
    return {
      key: card.cardId,
      template: html`<mc-pool-card
        data-key=${`cell:${card.cardId}`}
        data-card-id=${card.cardId}
        card-id=${card.cardId}
        .picture=${card.picture}
        .titleText=${card.title}
        .cost=${card.cost}
        cost-color=${card.costBadge?.color ?? ""}
        cost-ink=${card.costBadge?.ink ?? ""}
        .caption=${card.caption}
        .copies=${card.quantity}
        .highlighted=${card.shown}
        show-count
        @mc-pressed=${(event: CustomEvent<{ action: unknown }>) => {
          event.stopPropagation();
          this.dispatchEvent(
            new CustomEvent("mc-decks", {
              detail: { type: "card", cardId: card.cardId, via: "press" },
              bubbles: true,
              composed: true,
            }),
          );
        }}
      ></mc-pool-card>`,
    };
  };

  override render() {
    if (this.count === 0) return nothing;
    return html`<mc-measured-list
      .count=${this.count}
      .layout=${this.#layout}
      .itemAt=${this.#item}
      .version=${[this.version, this.cardAt, this.cardScale]}
      .topKey=${this.topKey}
    ></mc-measured-list>`;
  }
}
