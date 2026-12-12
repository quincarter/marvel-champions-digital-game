import { McModSettingsSheet } from "./McModSettingsSheet.js";

if (!customElements.get("mc-mod-settings-sheet")) {
  customElements.define("mc-mod-settings-sheet", McModSettingsSheet);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-mod-settings-sheet": McModSettingsSheet;
  }
}

export { McModSettingsSheet };
