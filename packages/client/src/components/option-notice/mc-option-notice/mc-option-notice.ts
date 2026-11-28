import { McOptionNotice } from "./McOptionNotice.js";

if (!customElements.get("mc-option-notice")) {
  customElements.define("mc-option-notice", McOptionNotice);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-option-notice": McOptionNotice;
  }
}

export { McOptionNotice };
