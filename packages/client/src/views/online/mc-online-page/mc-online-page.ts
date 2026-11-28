import { McOnlinePage } from "./McOnlinePage.js";

if (!customElements.get("mc-online-page")) {
  customElements.define("mc-online-page", McOnlinePage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-online-page": McOnlinePage;
  }
}
