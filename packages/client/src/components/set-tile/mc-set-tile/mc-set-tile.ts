import { McSetTile } from "./McSetTile.js";

if (!customElements.get("mc-set-tile")) {
  customElements.define("mc-set-tile", McSetTile);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-set-tile": McSetTile;
  }
}

export { McSetTile };
