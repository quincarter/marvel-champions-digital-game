import { McSettingsPage } from "./McSettingsPage.js";

if (!customElements.get("mc-settings-page")) {
  customElements.define("mc-settings-page", McSettingsPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-settings-page": McSettingsPage;
  }
}
