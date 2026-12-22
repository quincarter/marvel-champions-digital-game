import { html, nothing, type PropertyDeclarations } from "lit";
import "../mc-seats-part/mc-seats-part.js";
import { repeat } from "lit/directives/repeat.js";
import { layoutScale } from "../../../dom/scroll-geometry.js";
import { SeatsElement } from "../SeatsElement.js";
import type { HeroTileModel, PagingGlyphs } from "../seats.types.js";
import "../mc-hero-tile/mc-hero-tile.js";
import type { McHeroTile } from "../mc-hero-tile/McHeroTile.js";
import { NearViewController } from "./NearViewController.js";
import { McHeroRowStyles } from "./mc-hero-row.styles.js";

/** A page of a row, as a share of its width. */
const PAGE = 0.85;

/**
 * # Hero row
 * One row of hero tiles under a header strip: the `head` slot (the shelf's title, its See all) with the row's ‹ › buttons at
 * the strip's end, and the tiles scrolling sideways under a finger, a wheel or those buttons. The buttons are real buttons
 * beside the row, never over it. With `wrap` the tiles wrap as a grid (a pack opened to see all of it) and there are no
 * buttons. With `open` false only the strip shows (a folded shelf).
 *
 * The picture lease lives here: a tile loads its picture while it is near the row's view (sideways) and the row is near
 * `scrollRoot`'s view (down), and drops it when it is not. Without an `IntersectionObserver` every tile loads.
 *
 * @element mc-hero-row
 * @slot head - The strip's words and buttons.
 * @prop tiles - The tiles (`HeroTileModel[]`).
 * @prop open - Whether the tiles show (default true).
 * @prop wrap - Wrap the tiles as a grid, no buttons.
 * @prop scrollRoot - The element that scrolls the page down: where the row measures "near".
 * @prop previousLabel - The ‹ button's accessible name; `nextLabel` the › button's.
 * @prop shelfLabel - The shelf's title, added to both buttons' names.
 * @prop hint - The pad's paging glyphs to draw beside the buttons, or null.
 */
export class McHeroRow extends SeatsElement {
  static override styles = [McHeroRowStyles];

  static override properties: PropertyDeclarations = {
    tiles: { attribute: false },
    open: { type: Boolean },
    wrap: { type: Boolean, reflect: true },
    scrollRoot: { attribute: false },
    previousLabel: { type: String, attribute: "previous-label" },
    nextLabel: { type: String, attribute: "next-label" },
    shelfLabel: { type: String, attribute: "shelf-label" },
    hint: { attribute: false },
  };

  declare tiles: readonly HeroTileModel[];
  declare open: boolean;
  declare wrap: boolean;
  declare scrollRoot: Element | null;
  declare previousLabel: string;
  declare nextLabel: string;
  declare shelfLabel: string;
  declare hint: PagingGlyphs | null;

  readonly #near = new NearViewController(this);

  constructor() {
    super();
    this.tiles = [];
    this.open = true;
    this.wrap = false;
    this.scrollRoot = null;
    this.previousLabel = "";
    this.nextLabel = "";
    this.shelfLabel = "";
    this.hint = null;
  }

  /** The element that scrolls the tiles sideways (or, wrapped, the grid). */
  get rowElement(): HTMLElement | null {
    return this.renderRoot.querySelector(".row");
  }

  /** Whether the row can go that way now (it has more tiles to show on that side). */
  canPage(direction: 1 | -1): boolean {
    const row = this.rowElement;
    if (!row || this.wrap) return false;
    return direction < 0 ? row.scrollLeft > 1 : row.scrollLeft + row.clientWidth < row.scrollWidth - 1;
  }

  /** Scrolls the row by a page; the key of the first tile at its start afterwards, or null when it cannot go that way. */
  page(direction: 1 | -1): string | null {
    const row = this.rowElement;
    if (!row || !this.canPage(direction)) return null;
    row.scrollLeft += direction * row.clientWidth * PAGE;
    const edge = row.getBoundingClientRect().left;
    const slack = layoutScale(row).x;
    for (const tile of row.querySelectorAll<McHeroTile>("mc-hero-tile")) {
      // The first card fully in view, at the row's left edge (one half under the edge is not the one to land on).
      if (tile.getBoundingClientRect().left >= edge - slack) return tile.model?.key ?? null;
    }
    return null;
  }

  #chevron(direction: 1 | -1) {
    const hint = this.hint;
    const specs = hint ? (direction < 0 ? hint.previous : hint.next) : null;
    return html`${
        hint && specs
          ? html`<mc-glyph
              class="hint"
              .specs=${specs}
              .height=${hint.height}
              .openness=${1}
              ground="paper"
              ?still=${hint.still}
            ></mc-glyph>`
          : nothing
      }<mc-seats-part
        .action=${{ type: "page", direction }}
        @mc-pressed=${(event: Event) => {
          event.stopPropagation();
          this.page(direction);
        }}
        ><button
          type="button"
          class="chev"
          aria-label=${[direction < 0 ? this.previousLabel : this.nextLabel, this.shelfLabel]
            .filter((part) => part !== "")
            .join(": ")}
        >
          ${direction < 0 ? "‹" : "›"}
        </button></mc-seats-part
      >`;
  }

  override render() {
    const paged = this.open && !this.wrap;
    return html`<div class="bar">
        <slot name="head"></slot>
        ${paged ? html`<div class=${this.hint ? "chevrons hinted" : "chevrons"}>${this.#chevron(-1)}${this.#chevron(1)}</div>` : nothing}
      </div>
      ${
        this.open
          ? html`<div class="row">
              ${repeat(
                this.tiles,
                (tile) => tile.key,
                (tile) =>
                  html`<mc-hero-tile
                    data-key=${tile.key}
                    .model=${tile}
                    .near=${this.#near.isNear(tile.key)}
                  ></mc-hero-tile>`,
              )}
            </div>`
          : nothing
      }`;
  }
}
