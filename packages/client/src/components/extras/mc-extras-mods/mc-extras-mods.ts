import { McExtrasMods } from "./McExtrasMods.js";

if (!customElements.get("mc-extras-mods")) {
  customElements.define("mc-extras-mods", McExtrasMods);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-extras-mods": McExtrasMods;
  }
}

export { McExtrasMods };
