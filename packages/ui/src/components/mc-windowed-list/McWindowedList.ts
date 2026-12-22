import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { styleMap } from "lit/directives/style-map.js";
import { layoutScale } from "../../shared/layout-scale.js";
import { McWindowedListStyles } from "./mc-windowed-list.styles.js";
import type { SizeDetail, ViewportBox, WindowDetail, WindowedItem } from "./mc-windowed-list.types.js";

/** The rows built above and below the viewport, so a scroll shows items already in place. */
export const WINDOW_OVERSCAN_ROWS = 2;

/** The largest scroll offset a list of `rowCount` rows can have (what the browser clamps `scrollTop` to). */
export function clampScroll(rowHeight: number, rowCount: number, viewHeight: number, scrollTop: number): number {
  return Math.max(0, Math.min(scrollTop, rowCount * rowHeight - viewHeight));
}

/**
 * The rows to build for a scroll offset: `[start, end)`, or an empty window with nothing to show. A scroll that leaves
 * both ends where they were needs no new rows.
 */
export function windowOf(
  rowHeight: number,
  rowCount: number,
  viewHeight: number,
  scrollTop: number,
  overscan = WINDOW_OVERSCAN_ROWS,
): WindowDetail {
  if (rowHeight <= 0 || rowCount <= 0) return { start: 0, end: 0 };
  // A scroll offset past the content (the list just shrank, as a filter does) is the browser's clamp, so the window is
  // the last rows rather than an empty one until the next scroll event.
  const top = clampScroll(rowHeight, rowCount, viewHeight, scrollTop);
  const start = Math.max(0, Math.floor(top / rowHeight) - overscan);
  const end = Math.min(rowCount, Math.ceil((top + viewHeight) / rowHeight) + overscan);
  return { start, end };
}

/**
 * # Windowed list
 * A native scroller as tall as every row, of which only the rows near the viewport are built, so a list of thousands of
 * items costs what a screen of them does. Rows are `columns` items wide (a grid of cards) or one (a list). `renderItem`
 * draws one item and is asked only for the items in the window. The list scrolls natively: a swipe over it presses
 * nothing, since its items take presses through `onTap`.
 *
 * The list owns the one measurement of itself: its own resize observer, attached for as long as it is in the page, so a
 * parent that swaps it for a placeholder and back, or detaches and reattaches it, never has a stale observer to
 * reconcile. `mc-size` tells the parent the list's width and height (a parent that lays items out by width, such as a grid
 * whose columns follow it, listens to that instead of observing the list again).
 *
 * `renderItem` is asked again whenever `version` changes, and whenever the window moves: a parent whose items read its own
 * state (a model replaced with the same count, art loaded, a language switched) bumps `version` (any value; a new object
 * is enough). Without it the list would keep the items it built until a scroll or resize rebuilt them.
 *
 * `itemKey(index)` names an item by what it is (a card id), not where it sits. Every built item is one keyed child of the
 * list, placed by its own row and column, so a card keeps its element wherever it moves (the same row, another row after a
 * resize changes the column count, a reorder): a press that began on a card ends on that card. Without `itemKey` an item
 * is keyed by its index. Keys must be unique among the items.
 *
 * Every item keeps its place in the layout whether or not it is built, so `rectOfIndex` can say where any item is (a
 * focus stop for a card that is scrolled away) and `scrollToIndex` brings it into view.
 *
 * @element mc-windowed-list
 * @attr count - How many items.
 * @attr row-height - One row's height in px (items in the same row share it).
 * @attr columns - Items per row (1).
 * @attr column-gap - The gap between items of a row, px.
 * @attr row-gap - The empty space under each row, px, inside `row-height` (a row's items are `row-height - row-gap` tall;
 *   rows are `row-height` apart).
 * @prop renderItem - `(index) => TemplateResult`.
 * @prop itemKey - `(index) => key`: an item's identity (its index when unset).
 * @prop version - Any value; a changed one draws every built item again.
 * @fires mc-size - `SizeDetail`: the list's width or height changed (also once when it first measures).
 * @fires mc-window - `WindowDetail`: the rows built changed.
 */
export class McWindowedList extends LitElement {
  static override styles = [McWindowedListStyles];

  static override properties: PropertyDeclarations = {
    count: { type: Number },
    rowHeight: { type: Number, attribute: "row-height" },
    columns: { type: Number },
    columnGap: { type: Number, attribute: "column-gap" },
    rowGap: { type: Number, attribute: "row-gap" },
    renderItem: { attribute: false },
    itemKey: { attribute: false },
    version: { attribute: false },
    scrolled: { state: true },
    viewHeight: { state: true },
    viewWidth: { state: true },
  };

  declare count: number;
  declare rowHeight: number;
  declare columns: number;
  declare columnGap: number;
  declare rowGap: number;
  declare renderItem: WindowedItem | null;
  declare itemKey: ((index: number) => unknown) | null;
  declare version: unknown;
  declare scrolled: number;
  declare viewHeight: number;
  declare viewWidth: number;
  #resize: ResizeObserver | null = null;
  #told = "";
  #toldSize = "";

  constructor() {
    super();
    this.count = 0;
    this.rowHeight = 0;
    this.columns = 1;
    this.columnGap = 0;
    this.rowGap = 0;
    this.renderItem = null;
    this.itemKey = null;
    this.version = undefined;
    this.scrolled = 0;
    this.viewHeight = 0;
    this.viewWidth = 0;
  }

  /** How many rows the items fill. */
  get rows(): number {
    return Math.ceil(this.count / Math.max(1, this.columns));
  }

  /** The rows built now. */
  get window(): WindowDetail {
    return windowOf(this.rowHeight, this.rows, this.viewHeight, this.scrolled);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener("scroll", this.#onScroll, { passive: true });
    if (typeof ResizeObserver !== "undefined") {
      this.#resize = new ResizeObserver(() => this.#measure());
      this.#resize.observe(this);
    }
    this.#measure();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.removeEventListener("scroll", this.#onScroll);
    this.#resize?.disconnect();
    this.#resize = null;
  }

  #measure(): void {
    this.viewHeight = this.clientHeight;
    this.viewWidth = this.clientWidth;
  }

  readonly #onScroll = (): void => {
    this.scrolled = this.scrollTop;
  };

  protected override willUpdate(): void {
    // The content shrank under a deep scroll (a filter): keep the published offset inside it, as the browser does.
    if (this.rowHeight <= 0) return;
    const limit = clampScroll(this.rowHeight, this.rows, this.viewHeight, this.scrolled);
    if (limit !== this.scrolled) this.scrolled = limit;
  }

  /** Back to the top (a new search or filter). */
  resetScroll(): void {
    this.scrollTop = 0;
    this.scrolled = 0;
  }

  /** Where item `index` is on screen now, in viewport px, whether or not it is built. */
  rectOfIndex(index: number): ViewportBox {
    const box = this.getBoundingClientRect();
    const columns = Math.max(1, this.columns);
    const row = Math.floor(index / columns);
    const column = index % columns;
    const width = Math.max(1, this.clientWidth);
    const cell = (width - (columns - 1) * this.columnGap) / columns;
    // The list's own maths are layout pixels; the answer is screen pixels, like the box it starts from.
    const scale = layoutScale(this);
    return {
      x: box.x + column * (cell + this.columnGap) * scale.x,
      y: box.y + (row * this.rowHeight - this.scrollTop) * scale.y,
      width: cell * scale.x,
      height: Math.max(0, this.rowHeight - this.rowGap) * scale.y,
    };
  }

  /** Scrolls so item `index` is wholly in view. */
  scrollToIndex(index: number): void {
    const row = Math.floor(index / Math.max(1, this.columns));
    const top = row * this.rowHeight;
    if (top < this.scrollTop) this.scrollTop = top;
    else if (top + this.rowHeight > this.scrollTop + this.clientHeight)
      this.scrollTop = top + this.rowHeight - this.clientHeight;
  }

  protected override updated(): void {
    const size = `${this.viewWidth}x${this.viewHeight}`;
    if (size !== this.#toldSize) {
      this.#toldSize = size;
      this.dispatchEvent(
        new CustomEvent<SizeDetail>("mc-size", {
          detail: { width: this.viewWidth, height: this.viewHeight },
          bubbles: true,
          composed: true,
        }),
      );
    }
    const { start, end } = this.window;
    const key = `${start}-${end}-${this.rows}`;
    if (key === this.#told) return;
    this.#told = key;
    this.dispatchEvent(
      new CustomEvent<WindowDetail>("mc-window", { detail: { start, end }, bubbles: true, composed: true }),
    );
  }

  override render() {
    const render = this.renderItem;
    const key = this.itemKey;
    if (!render || this.rowHeight <= 0 || this.count <= 0) return nothing;
    const { start, end } = this.window;
    const columns = Math.max(1, this.columns);
    const first = start * columns;
    const last = Math.min(this.count, end * columns);
    const indices = Array.from({ length: Math.max(0, last - first) }, (_, i) => first + i);
    const height = `${Math.max(0, this.rowHeight - this.rowGap)}px`;
    // One keyed repeat over every visible item, each placed by its own row and column: a card that changes row (a resize
    // that changes the column count, a reorder) keeps its element, as one that stays in its row does.
    return html`<div
      class="space"
      style=${styleMap({
        height: `${this.rows * this.rowHeight}px`,
        "--columns": String(columns),
        "--column-gap": `${this.columnGap}px`,
      })}
    >
      ${repeat(
        indices,
        (index) => (key ? key(index) : index),
        (index) =>
          html`<div
            class="cell"
            style=${styleMap({
              top: `${Math.floor(index / columns) * this.rowHeight}px`,
              height,
              "--col": String(index % columns),
            })}
          >
            ${render(index)}
          </div>`,
      )}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-windowed-list": McWindowedList;
  }
  interface HTMLElementEventMap {
    "mc-size": CustomEvent<SizeDetail>;
    "mc-window": CustomEvent<WindowDetail>;
  }
}
