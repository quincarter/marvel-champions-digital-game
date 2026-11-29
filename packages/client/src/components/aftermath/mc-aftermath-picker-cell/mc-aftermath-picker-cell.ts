import { McAftermathPickerCell } from "./McAftermathPickerCell.js";

if (!customElements.get("mc-aftermath-picker-cell")) {
  customElements.define("mc-aftermath-picker-cell", McAftermathPickerCell);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-aftermath-picker-cell": McAftermathPickerCell;
  }
}
