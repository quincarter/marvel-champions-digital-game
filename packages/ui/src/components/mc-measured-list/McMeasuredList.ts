import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import "../mc-windowed-list/mc-windowed-list.js";
import type { McWindowedList } from "../mc-windowed-list/McWindowedList.js";
import type { SizeDetail, ViewportBox, WindowDetail } from "../mc-windowed-list/mc-windowed-list.types.js";
import { McMeasuredListStyles } from "./mc-measured-list.styles.js";
import type { MeasuredItem, MeasuredItemAt, MeasuredLayout, MeasuredLayoutFor } from "./mc-measured-list.types.js";

/** The width a layout is asked for until the list has measured itself (one frame). */
export const MEASURED_FALLBACK_WIDTH = 640;

/**
 * # Measured list
 * The one measured, virtualized, keyed list of items that a pool of cards (the deck builder's, the Decks screen's) is made
 * of: `mc-windowed-list` for the scrolling and the windowing, plus the measuring a grid of cards needs on top of it. The
 * list measures its own width (`mc-size`), asks `layout(width)` how that width splits into columns and a row height, and
 * draws only the items near the viewport. A screen that shows a pool is a thin consumer of this: it says how a width becomes
 * a layout, what an item looks like and what names it, and nothing else.
 *
 * - **Identity.** An item's `key` names it by what it is (a card id). A search, a reorder or a column count that moves
 *   cards under a press keeps each card's own control, so a press that began on a card ends on that card.
 * - **Filtering while scrolled.** A list that shrinks under a deep scroll keeps a valid window (the windowed list clamps it).
 *   `topKey` scrolls back to the top when it changes (a new search, filter or deck).
 * - **Offscreen focus.** Every item keeps its place whether or not it is built: `rectOfIndex` says where item `index` is on
 *   screen (a focus stop for a card scrolled away) and `scrollToIndex` brings it into view.
 * - **Redraw.** Items read their owner's state when drawn; bump `version` (any value) when that state changes.
 *
 * @element mc-measured-list
 * @prop count - How many items.
 * @prop layout - `(width) => MeasuredLayout`: columns, row height, gaps and the CSS variables the items read.
 * @prop itemAt - `(index) => { key, template }`: the item, asked only for the items in the window (once per draw).
 * @prop version - Any value; a changed one draws every built item again.
 * @prop topKey - A changed value scrolls to the top.
 * @prop fallbackWidth - The width the layout is asked for before the first measure (640).
 * @fires mc-size - From the list: its width or height changed.
 * @fires mc-window - From the list: the rows built changed.
 */
export class McMeasuredList extends LitElement {
  static override styles = [McMeasuredListStyles];

  static override properties: PropertyDeclarations = {
    count: { type: Number },
    layout: { attribute: false },
    itemAt: { attribute: false },
    version: { attribute: false },
    topKey: { attribute: false },
    fallbackWidth: { type: Number, attribute: "fallback-width" },
    width: { state: true },
  };

  declare count: number;
  declare layout: MeasuredLayoutFor | null;
  declare itemAt: MeasuredItemAt | null;
  declare version: unknown;
  declare topKey: unknown;
  declare fallbackWidth: number;
  /** The list's own width, from `mc-size`: 0 until it has measured itself. */
  declare width: number;
  #seenTop: unknown = undefined;
  /**
   * The items asked for since this list last drew, for the rows the list builds now: a card is asked for once, for its key
   * and for its look. It is pruned as the window moves (`mc-window`), so it holds the window and its overscan, never every
   * card a long scroll has passed.
   */
  #drawn = new Map<number, MeasuredItem>();

  constructor() {
    super();
    this.count = 0;
    this.layout = null;
    this.itemAt = null;
    this.version = undefined;
    this.topKey = undefined;
    this.fallbackWidth = MEASURED_FALLBACK_WIDTH;
    this.width = 0;
  }

  /** The windowed list: the native scroller (what the pad's stick and paging move). */
  get scroller(): McWindowedList | null {
    return this.renderRoot.querySelector<McWindowedList>("mc-windowed-list");
  }

  /** The layout now: measured once the list has a width, a stand-in for the first frame. */
  get measures(): MeasuredLayout | null {
    return this.layout ? this.layout(this.width > 0 ? this.width : this.fallbackWidth) : null;
  }

  /** The layout of the measured width, or null until the list has measured itself. */
  get geometry(): MeasuredLayout | null {
    return this.width > 0 ? this.measures : null;
  }

  /** Where item `index` is on screen now, in viewport px, whether or not it is built; null with nothing drawn. */
  rectOfIndex(index: number): ViewportBox | null {
    return this.scroller?.rectOfIndex(index) ?? null;
  }

  /** Scrolls so item `index` is wholly in view (nothing until the list has measured itself). */
  scrollToIndex(index: number): void {
    if (this.width > 0) this.scroller?.scrollToIndex(index);
  }

  /** Back to the top. */
  resetScroll(): void {
    this.scroller?.resetScroll();
  }

  /** How many items the cache holds (the window and its overscan at most). */
  get cachedItems(): number {
    return this.#drawn.size;
  }

  /** The window moved: forget the items outside the rows it builds. */
  readonly #windowed = (event: CustomEvent<WindowDetail>): void => {
    const columns = Math.max(1, this.scroller?.columns ?? 1);
    const first = event.detail.start * columns;
    const last = event.detail.end * columns;
    for (const index of this.#drawn.keys()) if (index < first || index >= last) this.#drawn.delete(index);
  };

  readonly #sized = (event: CustomEvent<SizeDetail>): void => {
    this.width = event.detail.width;
  };

  #item(index: number): MeasuredItem {
    let item = this.#drawn.get(index);
    if (!item) {
      item = this.itemAt!(index);
      this.#drawn.set(index, item);
    }
    return item;
  }

  readonly #keyOf = (index: number): unknown => this.#item(index).key;
  readonly #templateOf = (index: number) => this.#item(index).template;

  protected override willUpdate(): void {
    // Whatever drew the items last read state that may have changed since: ask again.
    this.#drawn.clear();
  }

  protected override updated(changed: PropertyValues): void {
    if (changed.has("topKey") && this.topKey !== this.#seenTop) {
      const first = this.#seenTop === undefined;
      this.#seenTop = this.topKey;
      if (!first) this.resetScroll();
    }
  }

  override render() {
    const measures = this.measures;
    if (!measures || !this.itemAt || this.count <= 0) return nothing;
    return html`<mc-windowed-list
      style=${styleMap({ ...measures.vars })}
      .count=${this.count}
      .rowHeight=${measures.rowHeight}
      .rowGap=${measures.rowGap ?? 0}
      .columns=${measures.columns}
      .columnGap=${measures.columnGap ?? 0}
      .renderItem=${this.#templateOf}
      .itemKey=${this.#keyOf}
      .version=${[this.version, this.itemAt, this.count, this.layout]}
      @mc-size=${this.#sized}
      @mc-window=${this.#windowed}
    ></mc-windowed-list>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-measured-list": McMeasuredList;
  }
}
