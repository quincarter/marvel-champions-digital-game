import { McAftermathPicker } from "./McAftermathPicker.js";

if (!customElements.get("mc-aftermath-picker")) {
  customElements.define("mc-aftermath-picker", McAftermathPicker);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-aftermath-picker": McAftermathPicker;
  }
}
