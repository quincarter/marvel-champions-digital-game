import { McInspectSheet } from "./McInspectSheet.js";

if (!customElements.get("mc-inspect-sheet")) {
  customElements.define("mc-inspect-sheet", McInspectSheet);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-inspect-sheet": McInspectSheet;
  }
}

export { McInspectSheet };
