import type { PressSemantics } from "@mc/ui";
import type { ModStoreEventDetail } from "./mod-store-events.types.js";
import type { PackTileModel } from "../mc-pack-tile/mc-pack-tile.types.js";

/**
 * What a pack tile (or the featured banner) does when pressed, in Select mode or out of it (issue #1274): out of it, its
 * page opens; in it, a pack that can be installed joins or leaves the picks, and any other says nothing.
 */
export function tilePressOf(tile: Pick<PackTileModel, "id" | "select"> | null): ModStoreEventDetail | null {
  if (!tile) return null;
  if (!tile.select) return { type: "open-pack", id: tile.id };
  return tile.select.selectable ? { type: "toggle-select", id: tile.id } : null;
}

/** What the tile is to assistive technology: a button, or in Select mode a checkbox with its state (or an inert button). */
export function tileSemanticsOf(tile: Pick<PackTileModel, "select"> | null): PressSemantics {
  const select = tile?.select;
  if (!select) return { role: "button" };
  return select.selectable ? { role: "checkbox", checked: select.checked } : { role: "button", disabled: true };
}
