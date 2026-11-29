import { McEpicSheet } from "./McEpicSheet.js";

if (!customElements.get("mc-epic-sheet")) {
  customElements.define("mc-epic-sheet", McEpicSheet);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-epic-sheet": McEpicSheet;
  }
}
