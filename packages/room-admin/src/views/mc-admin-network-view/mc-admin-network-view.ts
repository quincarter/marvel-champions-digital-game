import { McAdminNetworkView } from "./McAdminNetworkView.js";

export { McAdminNetworkView };

if (!customElements.get("mc-admin-network-view")) {
  customElements.define("mc-admin-network-view", McAdminNetworkView);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-network-view": McAdminNetworkView;
  }
}
