import { McAftermathOption } from "./McAftermathOption.js";

if (!customElements.get("mc-aftermath-option")) {
  customElements.define("mc-aftermath-option", McAftermathOption);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-aftermath-option": McAftermathOption;
  }
}
