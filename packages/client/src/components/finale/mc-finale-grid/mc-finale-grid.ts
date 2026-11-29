import { McFinaleGrid } from "./McFinaleGrid.js";

if (!customElements.get("mc-finale-grid")) {
  customElements.define("mc-finale-grid", McFinaleGrid);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-finale-grid": McFinaleGrid;
  }
}
