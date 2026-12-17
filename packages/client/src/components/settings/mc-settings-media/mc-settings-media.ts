import { McSettingsMedia } from "./McSettingsMedia.js";

if (!customElements.get("mc-settings-media")) customElements.define("mc-settings-media", McSettingsMedia);

declare global {
  interface HTMLElementTagNameMap {
    "mc-settings-media": McSettingsMedia;
  }
}

export { McSettingsMedia };
