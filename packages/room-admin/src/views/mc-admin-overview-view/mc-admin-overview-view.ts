import { McAdminOverviewView } from "./McAdminOverviewView.js";

export { McAdminOverviewView };

if (!customElements.get("mc-admin-overview-view")) {
  customElements.define("mc-admin-overview-view", McAdminOverviewView);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-overview-view": McAdminOverviewView;
  }
}
