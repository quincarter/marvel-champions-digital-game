import "../controls/mc-glyph-hint/mc-glyph-hint.js";
import "../mc-button/mc-button.js";
import "../mc-card-art/mc-card-art.js";
import "../mc-picture-tile/mc-picture-tile.js";
import { McTableLog } from "./McTableLog.js";

if (!customElements.get("mc-table-log")) customElements.define("mc-table-log", McTableLog);

declare global {
  interface HTMLElementTagNameMap {
    "mc-table-log": McTableLog;
  }
}

export { McTableLog };
