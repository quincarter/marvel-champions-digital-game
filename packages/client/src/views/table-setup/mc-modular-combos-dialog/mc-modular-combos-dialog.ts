import { McModularCombosDialog } from "./McModularCombosDialog.js";

if (!customElements.get("mc-modular-combos-dialog")) {
  customElements.define("mc-modular-combos-dialog", McModularCombosDialog);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-modular-combos-dialog": McModularCombosDialog;
  }
}
