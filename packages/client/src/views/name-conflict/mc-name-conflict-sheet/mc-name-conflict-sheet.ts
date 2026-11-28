import { McNameConflictSheet } from "./McNameConflictSheet.js";

if (!customElements.get("mc-name-conflict-sheet")) {
  customElements.define("mc-name-conflict-sheet", McNameConflictSheet);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-name-conflict-sheet": McNameConflictSheet;
  }
}
