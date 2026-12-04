import "../mc-printing-option/mc-printing-option.js";
import { McPrintingPicker } from "./McPrintingPicker.js";

if (!customElements.get("mc-printing-picker")) {
  customElements.define("mc-printing-picker", McPrintingPicker);
}

export { McPrintingPicker };
