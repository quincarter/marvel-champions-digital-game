import { McReplacementRow } from "./McReplacementRow.js";

if (!customElements.get("mc-replacement-row")) {
  customElements.define("mc-replacement-row", McReplacementRow);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-replacement-row": McReplacementRow;
  }
}
