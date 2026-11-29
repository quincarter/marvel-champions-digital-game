import { html, nothing, type PropertyDeclarations, type TemplateResult } from "lit";
import "../mc-seats-part/mc-seats-part.js";
import { SeatsElement } from "../SeatsElement.js";
import type { HeroShelfModel, PagingGlyphs, SeatsEvent } from "../seats.types.js";
import "../mc-hero-row/mc-hero-row.js";
import type { McHeroRow } from "../mc-hero-row/McHeroRow.js";
import { McHeroShelfStyles } from "./mc-hero-shelf.styles.js";

/**
 * # Hero shelf
 * One pack's shelf: a header (the pack's cover, its title with the rule and the count, a fold chevron, "See all") over a
 * sideways row of hero tiles (`mc-hero-row`). The header is one stop, `hero-shelf:<pack id>`: pressing it folds or
 * unfolds the shelf (`open` says which it is now) or, for a shelf that never folds (`open` undefined), opens the pack as
 * a grid. "See all" is a button of its own beside the row's arrows, a stop of its own (`hero-shelf-all:<pack id>`) so
 * the pad and keyboard route reach it. The Recommended strip (`McRecStrip`) is this shelf with its own look and header.
 *
 * @element mc-hero-shelf
 * @prop shelf - The shelf (`HeroShelfModel`).
 * @prop previousLabel - The previous button's accessible name; `nextLabel` the next button's.
 * @prop hint - The pad's paging glyphs for this shelf, or null.
 * @prop scrollRoot - The element that scrolls the page down (pictures load near its view).
 * @fires mc-seats - `{ type: "shelf", id, change: "fold" | "all" }`; a tile's `{ type: "hero", key, via }`.
 */
export class McHeroShelf extends SeatsElement {
  static override styles = [McHeroShelfStyles];

  static override properties: PropertyDeclarations = {
    shelf: { attribute: false },
    previousLabel: { type: String, attribute: "previous-label" },
    nextLabel: { type: String, attribute: "next-label" },
    hint: { attribute: false },
    scrollRoot: { attribute: false },
  };

  declare shelf: HeroShelfModel | null;
  declare previousLabel: string;
  declare nextLabel: string;
  declare hint: PagingGlyphs | null;
  declare scrollRoot: Element | null;

  constructor() {
    super();
    this.shelf = null;
    this.previousLabel = "";
    this.nextLabel = "";
    this.hint = null;
    this.scrollRoot = null;
  }

  /** The row of tiles, for paging and scroll state. */
  get row(): McHeroRow | null {
    return this.renderRoot.querySelector("mc-hero-row");
  }

  /** The header's one stop: what a press raises, its focus key and `aria-expanded` (a variant says its own). */
  protected headerPress(shelf: HeroShelfModel): {
    action: SeatsEvent;
    stop: string;
    expanded: string | typeof nothing;
  } {
    const folds = shelf.open !== undefined;
    return {
      action: { type: "shelf", id: shelf.id, change: folds ? "fold" : "all" },
      stop: `hero-shelf:${shelf.id}`,
      expanded: folds ? String(shelf.open) : nothing,
    };
  }

  /** The pack's cover at the header's start (a variant without one returns nothing). */
  protected cover(shelf: HeroShelfModel): TemplateResult | typeof nothing {
    return shelf.cover
      ? html`<mc-picture-tile class="cover" .picture=${shelf.cover} .frame=${1.5}></mc-picture-tile>`
      : nothing;
  }

  /** "See all" beside the row's arrows (a variant without one returns nothing). */
  protected seeAll(shelf: HeroShelfModel): TemplateResult | typeof nothing {
    return shelf.seeAll
      ? html`<mc-seats-part slot="head" .action=${{ type: "shelf", id: shelf.id, change: "all" }}
          ><button
            type="button"
            class="all"
            data-stop=${`hero-shelf-all:${shelf.id}`}
            aria-label=${`${shelf.seeAll}: ${shelf.title}`}
          >
            ${shelf.seeAll}
          </button></mc-seats-part
        >`
      : nothing;
  }

  override render() {
    const shelf = this.shelf;
    if (!shelf) return nothing;
    const press = this.headerPress(shelf);
    return html`<mc-hero-row
      .tiles=${shelf.tiles}
      .open=${shelf.open !== false}
      .scrollRoot=${this.scrollRoot}
      .hint=${this.hint}
      previous-label=${this.previousLabel}
      next-label=${this.nextLabel}
      shelf-label=${shelf.title}
    >
      <div slot="head" class="title">
        ${this.cover(shelf)}
        <mc-section-header .label=${shelf.title} .count=${shelf.count} .open=${shelf.open}></mc-section-header>
        <mc-seats-part .action=${press.action}
          ><button
            type="button"
            class="tap"
            data-stop=${press.stop}
            aria-label=${shelf.title}
            aria-expanded=${press.expanded}
          ></button
        ></mc-seats-part>
      </div>
      ${this.seeAll(shelf)}
    </mc-hero-row>`;
  }
}
