import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import type { McWindowedList, SizeDetail } from "@mc/ui";
import { POOL_GRID_GAP, poolGridGeometry, type PoolGridGeometry } from "../../../view/deck-pool-grid.js";
import type { DecksPoolCard } from "../decks.types.js";
import { McDecksPoolGridStyles } from "./mc-decks-pool-grid.styles.js";

/**
 * # Pool grid
 * The card pool's cards in a grid that scrolls natively and draws only the rows near its window (a hero's pool is hundreds of
 * scans). The windowing is `mc-windowed-list`'s (the deck builder's pool uses the same one: one scroller, one resize
 * observer, one geometry for the cells it draws and the rects it reports); this element only turns the pane's width into
 * columns (`poolGridGeometry`, with the settings' card size) and a card into a cell. A cell is asked for (`cardAt`) only
 * while its row is in the window. A tap on a cell raises `card`; the picture raises the card hover and Inspect events.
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
    width: { state: true },
  };

  declare count: number;
  declare cardAt: (index: number) => DecksPoolCard;
  declare cardScale: number;
  declare topKey: number;
  declare version: string;
  /** The list's own width, from `mc-size` (the list measures itself). */
  declare width: number;
  #seenTop = -1;

  constructor() {
    super();
    this.count = 0;
    this.cardAt = () => {
      throw new Error("mc-decks-pool-grid: no cardAt");
    };
    this.cardScale = 1;
    this.topKey = 0;
    this.version = "";
    this.width = 0;
  }

  /** The windowed list: the pool's native scroller (what the pad's stick and paging move). */
  get scroller(): McWindowedList | null {
    return this.renderRoot.querySelector<McWindowedList>("mc-windowed-list");
  }

  /** The grid's geometry now, or null until the list has a width. */
  get geometry(): PoolGridGeometry | null {
    return this.width > 0 ? poolGridGeometry(this.width, this.count, false, this.cardScale) : null;
  }

  /** Card `index`'s cell as the screen shows it now (the scroll applied), in viewport pixels. */
  cellRect(index: number): DOMRect {
    const list = this.scroller;
    if (!list || !this.geometry) return this.getBoundingClientRect();
    const { x, y, width, height } = list.rectOfIndex(index);
    return new DOMRect(x, y, width, height);
  }

  /** Scrolls card `index`'s row into view, as a pad focus does. */
  scrollToIndex(index: number): void {
    if (this.geometry) this.scroller?.scrollToIndex(index);
  }

  readonly #sized = (event: CustomEvent<SizeDetail>): void => {
    this.width = event.detail.width;
  };

  /** The grid's measures; until the list has measured itself they are a stand-in for one frame. */
  #measures(): PoolGridGeometry {
    return poolGridGeometry(this.width || 640, this.count, false, this.cardScale);
  }

  /** One cell. Reads `cardAt` when it runs; the list draws it again when `version` or the card list changes. */
  readonly #cell = (index: number) => {
    const card = this.cardAt(index);
    const { columns } = this.#measures();
    return html`<mc-pool-card
      data-key=${`cell:${Math.floor(index / columns)}.${index % columns}`}
      data-card-id=${card.cardId}
      card-id=${card.cardId}
      .picture=${card.picture}
      .titleText=${card.title}
      .cost=${card.cost}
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
    ></mc-pool-card>`;
  };

  protected override updated(changed: PropertyValues): void {
    if (changed.has("topKey") && this.topKey !== this.#seenTop) {
      this.#seenTop = this.topKey;
      this.scroller?.resetScroll();
    }
  }

  override render() {
    if (this.count === 0) return nothing;
    const { columns, cellWidth, artHeight, captionHeight, cellHeight } = this.#measures();
    return html`<mc-windowed-list
      style=${styleMap({
        "--cell-width": `${cellWidth}px`,
        "--art-height": `${artHeight}px`,
        "--caption-height": `${captionHeight}px`,
      })}
      .count=${this.count}
      .rowHeight=${cellHeight + POOL_GRID_GAP}
      .rowGap=${POOL_GRID_GAP}
      .columns=${columns}
      .columnGap=${POOL_GRID_GAP}
      .renderItem=${this.#cell}
      .version=${[this.version, this.cardAt, this.count]}
      @mc-size=${this.#sized}
    ></mc-windowed-list>`;
  }
}
