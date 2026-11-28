import { McOnlineNameDialog } from "./McOnlineNameDialog.js";

if (!customElements.get("mc-online-name-dialog")) {
  customElements.define("mc-online-name-dialog", McOnlineNameDialog);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-online-name-dialog": McOnlineNameDialog;
  }
}
