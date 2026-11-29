import { McSettingsSections } from "./McSettingsSections.js";

if (!customElements.get("mc-settings-sections")) {
  customElements.define("mc-settings-sections", McSettingsSections);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-settings-sections": McSettingsSections;
  }
}
