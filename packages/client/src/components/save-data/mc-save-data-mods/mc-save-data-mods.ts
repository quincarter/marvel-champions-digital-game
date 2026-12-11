import { McSaveDataMods } from "./McSaveDataMods.js";

if (!customElements.get("mc-save-data-mods")) {
  customElements.define("mc-save-data-mods", McSaveDataMods);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-save-data-mods": McSaveDataMods;
  }
}
