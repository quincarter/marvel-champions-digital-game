import { McRewindSheet } from "./McRewindSheet.js";

if (!customElements.get("mc-rewind-sheet")) {
  customElements.define("mc-rewind-sheet", McRewindSheet);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-rewind-sheet": McRewindSheet;
  }
}
