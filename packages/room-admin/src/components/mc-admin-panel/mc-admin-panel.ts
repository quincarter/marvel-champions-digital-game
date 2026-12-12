import { McAdminPanel } from "./McAdminPanel.js";

export { McAdminPanel };

if (!customElements.get("mc-admin-panel")) {
  customElements.define("mc-admin-panel", McAdminPanel);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-panel": McAdminPanel;
  }
}
