import { McPrintingOption } from "./McPrintingOption.js";

if (!customElements.get("mc-printing-option")) {
  customElements.define("mc-printing-option", McPrintingOption);
}

export { McPrintingOption };
