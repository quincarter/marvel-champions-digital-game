import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import { ModStoreElement } from "../shared/ModStoreElement.js";
import { ScrollMemory } from "../../../dom/scroll-memory.js";
import { ScrollRegionController } from "../../../dom/scroll-region.controller.js";
import "../mc-pack-tile/mc-pack-tile.js";
import "../mc-pack-feature/mc-pack-feature.js";
import { McPackGridStyles } from "./mc-pack-grid.styles.js";
import type { McPackGridProps } from "./mc-pack-grid.types.js";
import type { PackTileModel } from "../mc-pack-tile/mc-pack-tile.types.js";
import type { PackFeatureModel } from "../mc-pack-feature/mc-pack-feature.types.js";
import type { ModStoreSize } from "../shared/mod-store-size.types.js";

/**
 * # Pack grid
 * The store's packs as a native scrolling grid of `mc-pack-tile`s: as many columns as fit three hundred pixels each, a
 * row 136px tall (120 on a phone). A featured box set (`featured`) leads it as a banner across every column, two rows tall. Where it was scrolled to is kept by `listId` (a tab, under the filter it was left in)
 * and put back when that list comes round again; `scrollFrom` going up sends it to the top (a new filter).
 *
 * @element mc-pack-grid
 */
export class McPackGrid extends ModStoreElement implements McPackGridProps {
  static override styles = [ThemeStyles, McPackGridStyles];

  static override properties: PropertyDeclarations = {
    size: { type: String, reflect: true },
    tiles: { attribute: false },
    featured: { attribute: false },
    listId: { type: String, attribute: "list-id" },
    scrollFrom: { type: Number, attribute: "scroll-from" },
    scrollMemory: { attribute: false },
  };

  declare size: ModStoreSize;
  declare tiles: readonly PackTileModel[];
  declare featured: PackFeatureModel | null;
  declare listId: string;
  declare scrollFrom: number;
  /** Where lists were left: the store's own (handed down); a grid alone keeps its own. */
  declare scrollMemory: ScrollMemory;

  constructor() {
    super();
    this.size = "wide";
    this.tiles = [];
    this.featured = null;
    this.listId = "";
    this.scrollFrom = 0;
    this.scrollMemory = new ScrollMemory();
    this.#region = new ScrollRegionController(this, {
      scroller: () => this.scroller,
      key: () => this.listId,
      memory: () => this.scrollMemory,
      version: () => this.tiles,
      rendered: () => this.emitRendered(),
    });
  }

  readonly #region: ScrollRegionController;

  /** The native scroller: what the pad's stick and paging move. */
  get scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".scroller");
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("scrollFrom") && changed.get("scrollFrom") !== undefined) this.#region.reset();
  }

  override render() {
    return html`<div class="scroller grid" data-key="list:grid">
      ${
        this.featured
          ? html`<mc-pack-feature class="feature" size=${this.size} .feature=${this.featured}></mc-pack-feature>`
          : nothing
      }
      ${repeat(
        this.tiles,
        (tile) => tile.id,
        (tile) => html`<mc-pack-tile .tile=${tile}></mc-pack-tile>`,
      )}
    </div>`;
  }
}
