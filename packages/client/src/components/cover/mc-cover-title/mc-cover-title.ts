import { McCoverTitle } from "./McCoverTitle.js";

if (!customElements.get("mc-cover-title")) {
  customElements.define("mc-cover-title", McCoverTitle);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-cover-title": McCoverTitle;
  }
}
