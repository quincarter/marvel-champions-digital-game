import { McInspectNotice } from "./McInspectNotice.js";

if (!customElements.get("mc-inspect-notice")) {
  customElements.define("mc-inspect-notice", McInspectNotice);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-inspect-notice": McInspectNotice;
  }
}

export { McInspectNotice };
