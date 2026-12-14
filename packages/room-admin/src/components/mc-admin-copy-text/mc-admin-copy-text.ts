import { McAdminCopyText } from "./McAdminCopyText.js";

export { McAdminCopyText };

if (!customElements.get("mc-admin-copy-text")) {
  customElements.define("mc-admin-copy-text", McAdminCopyText);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-copy-text": McAdminCopyText;
  }
}
