import { McLayoutPicker } from "./McLayoutPicker.js";

if (!customElements.get("mc-layout-picker")) {
  customElements.define("mc-layout-picker", McLayoutPicker);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-layout-picker": McLayoutPicker;
  }
}
