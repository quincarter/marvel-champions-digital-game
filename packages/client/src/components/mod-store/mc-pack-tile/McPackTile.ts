import { html, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { ThemeStyles, type PressSemantics } from "@mc/ui";
import { ModStorePress } from "../shared/ModStorePress.js";
import type { ModStoreEventDetail } from "../shared/mod-store-events.types.js";
import { tilePressOf, tileSemanticsOf } from "../shared/mod-store-select.js";
import { McPackTileStyles } from "./mc-pack-tile.styles.js";
import type { McPackTileProps, PackTileModel } from "./mc-pack-tile.types.js";

/**
 * # Pack tile
 * One pack of the store's grid, the pack look of `mc-media-row`: its picture (the cover, the catalog's thumbnail, the
 * featured card, or the pack's initial on ink while nothing has loaded), name, byline, summary, size and the state chip
 * (a mark and the words, never colour alone; the call to action, Install or Update, is the red one). A tap, or the
 * focus route's Enter, opens the pack's page. In Select mode (`tile.select`) a pack that can be installed is a checkbox that
 * a tap or Enter toggles (`toggle-select`), and any other is dimmed and inert.
 *
 * @element mc-pack-tile
 * @fires mc-mod-store - `{ type: "open-pack", id }`, or in Select mode `{ type: "toggle-select", id }`.
 */
export class McPackTile extends ModStorePress implements McPackTileProps {
  static override styles = [ThemeStyles, McPackTileStyles];

  static override properties: PropertyDeclarations = {
    ...ModStorePress.properties,
    tile: { attribute: false },
  };

  declare tile: PackTileModel | null;

  constructor() {
    super();
    this.tile = null;
  }

  protected override pressed(): ModStoreEventDetail | null {
    return tilePressOf(this.tile);
  }

  protected override semantics(): PressSemantics {
    return tileSemanticsOf(this.tile);
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("tile") && this.tile) {
      // The keys the pad route and the specs know: `tile:<pack id>`.
      this.stop = `tile:${this.tile.id}`;
      this.setAttribute("data-key", this.stop);
    }
    if (changed.has("tile")) {
      // Select mode: a pack that cannot be installed is dimmed and inert, a picked one is outlined.
      this.disabled = this.tile?.select?.selectable === false;
      this.toggleAttribute("dim", this.disabled);
      this.toggleAttribute("checked", this.tile?.select?.checked === true);
    }
  }

  override render() {
    const tile = this.tile;
    if (!tile) return nothing;
    return html`<mc-media-row
      .heading=${tile.name}
      .meta=${tile.meta}
      .summary=${tile.summary}
      .foot=${tile.foot}
      .badge=${tile.badge}
      ?solid=${tile.solid}
      .src=${tile.thumb.src ?? ""}
      .retry=${tile.thumb.retry ?? ""}
      .letter=${tile.letter}
      .fit=${tile.thumb.fit}
      .focusY=${0.3}
    ></mc-media-row>`;
  }
}
