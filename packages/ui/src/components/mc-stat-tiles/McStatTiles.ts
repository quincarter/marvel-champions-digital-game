import { html, LitElement, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "../../shared/theme.styles.js";
import "../mc-stat-tile/mc-stat-tile.js";
import { McStatTilesStyles } from "./mc-stat-tiles.styles.js";
import type { StatTile } from "./mc-stat-tiles.types.js";

/**
 * # Stat tiles
 * Boxed counts (`mc-stat-tile`) in rows of equal-width cells. The caller decides how they wrap (`rows`), since that
 * depends on how much of each label has to fit. Or, with `tiles`, one flat list that wraps by CSS (flex-wrap, each tile
 * at least `--mc-stat-tile-min` wide, 96px): nothing is measured, whatever the width.
 *
 * @element mc-stat-tiles
 */
export class McStatTiles extends LitElement {
  static override styles = [ThemeStyles, McStatTilesStyles];

  static override properties: PropertyDeclarations = { rows: { attribute: false }, tiles: { attribute: false } };

  declare rows: readonly (readonly StatTile[])[];
  /** A flat list that wraps by CSS, instead of `rows`. */
  declare tiles: readonly StatTile[];

  constructor() {
    super();
    this.rows = [];
    this.tiles = [];
  }

  override render() {
    if (this.tiles.length > 0)
      return html`<div class="row wrap">
        ${this.tiles.map((tile) => html`<mc-stat-tile data-key=${tile.id} .text=${tile.text}></mc-stat-tile>`)}
      </div>`;
    return html`${this.rows.map(
      (row) =>
        html`<div class="row">
          ${row.map((tile) => html`<mc-stat-tile data-key=${tile.id} .text=${tile.text}></mc-stat-tile>`)}
        </div>`,
    )}`;
  }
}
