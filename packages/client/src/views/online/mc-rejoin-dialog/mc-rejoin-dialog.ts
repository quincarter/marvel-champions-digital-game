import { McRejoinDialog } from "./McRejoinDialog.js";

if (!customElements.get("mc-rejoin-dialog")) {
  customElements.define("mc-rejoin-dialog", McRejoinDialog);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-rejoin-dialog": McRejoinDialog;
  }
}
