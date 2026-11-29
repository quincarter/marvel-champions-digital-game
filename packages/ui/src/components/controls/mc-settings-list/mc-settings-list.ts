import { McSettingsList } from "./McSettingsList.js";

if (!customElements.get("mc-settings-list")) {
  customElements.define("mc-settings-list", McSettingsList);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-settings-list": McSettingsList;
  }
}

export { McSettingsList };
