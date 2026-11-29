import { McSettingsResolution } from "./McSettingsResolution.js";

if (!customElements.get("mc-settings-resolution")) {
  customElements.define("mc-settings-resolution", McSettingsResolution);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-settings-resolution": McSettingsResolution;
  }
}
