import { html, nothing, type PropertyDeclarations } from "lit";
import {
  ThemeStyles,
  type McMeasuredList,
  type McWindowedList,
  type MeasuredItemAt,
  type MeasuredLayout,
  type ViewportBox,
} from "@mc/ui";
import { poolGridGeometry } from "../../../view/deck-pool-grid.js";
import { hit } from "../../../tokens.js";
import { BuilderElement } from "../shared/BuilderElement.js";
import "../mc-pool-cell/mc-pool-cell.js";
import "../mc-pool-row/mc-pool-row.js";
import { McPoolListStyles } from "./mc-pool-list.styles.js";
import type { PoolGridMeasures, PoolListModel } from "./mc-pool-list.types.js";

/** Card view's column cap: enough that a 4K window's pool keeps cards near their usual size instead of blowing up. */
export const POOL_MAX_COLUMNS = 20;
/** The copy strip under each Card view cell. */
export const POOL_GRID_CONTROLS_HEIGHT = hit.target + 8;
const GRID_GAP = 12;
/** The width Card view lays out for until the list has measured itself (one frame). */
const POOL_FALLBACK_WIDTH = 600;
const CAPTION_HEIGHT = 46;
const DESKTOP_CAPTION_HEIGHT = 58;
/** A phone's Card view: two columns, with the name and type line drawn a size up in a taller caption. */
export const PHONE_POOL_COLUMNS = 2;
const PHONE_CAPTION_HEIGHT = 58;

/** Card view's columns and row height for a list `width` px wide holding `count` cards. */
export function gridMeasuresFor(
  width: number,
  count: number,
  cardScale: number,
  desktop: boolean,
  phone = false,
): PoolGridMeasures {
  const geometry = poolGridGeometry(width, count, desktop, cardScale, phone ? PHONE_POOL_COLUMNS : POOL_MAX_COLUMNS);
  return {
    columns: geometry.columns,
    rowHeight: geometry.cellHeight + POOL_GRID_CONTROLS_HEIGHT,
    gap: GRID_GAP,
    captionHeight: phone ? PHONE_CAPTION_HEIGHT : desktop ? DESKTOP_CAPTION_HEIGHT : CAPTION_HEIGHT,
  };
}

/**
 * # Pool list
 * The card pool as one native scroller of cards (Card view, a grid of pictures each with its own - and +) or rows (List
 * view), windowed: only the cards near the viewport are built, so a pool of thousands costs what a screen of them does. It
 * is a thin consumer of `mc-measured-list` (the same measured, virtualized list the Decks screen's pool is): this says
 * how a width becomes columns and what a card looks like, and the list measures, windows, keys each card by its id (a
 * press that began on a card ends on it, whatever the model did meanwhile) and keeps a valid window when a filter shrinks
 * the pool under a deep scroll.
 *
 * Every card keeps its place whether or not it is built: `rectOfIndex` says where card `index` is (a focus stop for a card
 * scrolled away) and `scrollToIndex` brings it into view. `mc-window` (from the list) says the built cards changed.
 *
 * @element mc-pool-list
 * @prop model - The pool (`PoolListModel`).
 * @fires mc-deck-builder - From its cells and rows: `open`, `add`, `remove`.
 * @fires mc-window - The window moved (`WindowDetail`).
 */
export class McPoolList extends BuilderElement {
  static override styles = [ThemeStyles, McPoolListStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    view: { type: String, reflect: true },
    phone: { type: Boolean, reflect: true },
  };

  declare model: PoolListModel | null;
  declare view: string;
  declare phone: boolean;

  constructor() {
    super();
    this.model = null;
    this.view = "grid";
    this.phone = false;
  }

  get #list(): McMeasuredList | null {
    return this.renderRoot.querySelector<McMeasuredList>("mc-measured-list");
  }

  /** The windowed list: the pool's native scroller (what the pad's stick and paging move). */
  get scroller(): McWindowedList | null {
    return this.#list?.scroller ?? null;
  }

  rectOfIndex(index: number): ViewportBox | null {
    return this.#list?.rectOfIndex(index) ?? null;
  }

  scrollToIndex(index: number): void {
    this.#list?.scrollToIndex(index);
  }

  resetScroll(): void {
    this.#list?.resetScroll();
  }

  protected override willUpdate(): void {
    this.view = this.model?.view ?? "grid";
    this.phone = this.model?.phone ?? false;
  }

  /**
   * Draws one card, with the card's id as its identity. It reads `this.model` when it runs, and the list is told the model
   * changed (`version`), so every built card is drawn again with the current model, not the one the list last built.
   */
  readonly #item: MeasuredItemAt = (index) => {
    const model = this.model;
    if (!model) return { key: index, template: html`` };
    const card = model.cardAt(index);
    return {
      key: card.cardId,
      template:
        model.view === "grid"
          ? html`<mc-pool-cell .model=${card}></mc-pool-cell>`
          : html`<mc-pool-row .model=${card} .thumbWidth=${model.thumbWidth}></mc-pool-row>`,
    };
  };

  /** How a width of the list becomes columns and a row height (Card view's follow the width; List view's is one column). */
  static layoutOf(model: PoolListModel, width: number): MeasuredLayout {
    if (model.view !== "grid") return { columns: 1, rowHeight: model.rowHeight, vars: captionVars(CAPTION_HEIGHT) };
    const grid = gridMeasuresFor(width, model.count, model.cardScale, model.desktop, model.phone);
    return {
      columns: grid.columns,
      rowHeight: grid.rowHeight,
      columnGap: grid.gap,
      vars: captionVars(grid.captionHeight, model.phone),
    };
  }

  override render() {
    const model = this.model;
    if (!model) return nothing;
    if (model.empty !== null || model.count === 0)
      return html`<div class="empty" data-key="pool-empty">${model.empty ?? ""}</div>`;
    return html`<mc-measured-list
      .count=${model.count}
      .layout=${(width: number) => McPoolList.layoutOf(model, width)}
      .itemAt=${this.#item}
      .version=${model}
      .fallbackWidth=${POOL_FALLBACK_WIDTH}
    ></mc-measured-list>`;
  }
}

/** What the cells read: the caption band's height, and a phone's larger name and type line. */
function captionVars(captionHeight: number, phone = false): Record<string, string> {
  return {
    "--caption": `${captionHeight}px`,
    "--caption-height": `${captionHeight}px`,
    ...(phone ? { "--pool-title-size": "14px", "--pool-line-size": "11px" } : {}),
  };
}
