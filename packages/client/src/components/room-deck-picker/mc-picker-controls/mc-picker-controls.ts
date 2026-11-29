import { McPickerControls } from "./McPickerControls.js";

if (!customElements.get("mc-picker-controls")) {
  customElements.define("mc-picker-controls", McPickerControls);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-picker-controls": McPickerControls;
  }
}
