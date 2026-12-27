import { McSettingsLayouts } from "./McSettingsLayouts.js";

if (!customElements.get("mc-settings-layouts")) {
  customElements.define("mc-settings-layouts", McSettingsLayouts);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-settings-layouts": McSettingsLayouts;
  }
}
