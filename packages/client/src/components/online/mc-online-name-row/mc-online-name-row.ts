import { McOnlineNameRow } from "./McOnlineNameRow.js";

if (!customElements.get("mc-online-name-row")) {
  customElements.define("mc-online-name-row", McOnlineNameRow);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-online-name-row": McOnlineNameRow;
  }
}
