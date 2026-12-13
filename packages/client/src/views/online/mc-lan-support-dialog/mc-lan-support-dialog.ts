import { McLanSupportDialog } from "./McLanSupportDialog.js";

if (!customElements.get("mc-lan-support-dialog")) {
  customElements.define("mc-lan-support-dialog", McLanSupportDialog);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-lan-support-dialog": McLanSupportDialog;
  }
}
