import { McFinaleCopy } from "./McFinaleCopy.js";

if (!customElements.get("mc-finale-copy")) {
  customElements.define("mc-finale-copy", McFinaleCopy);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-finale-copy": McFinaleCopy;
  }
}
