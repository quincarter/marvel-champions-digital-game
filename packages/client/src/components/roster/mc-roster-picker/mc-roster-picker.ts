import { McRosterPicker } from "./McRosterPicker.js";

if (!customElements.get("mc-roster-picker")) {
  customElements.define("mc-roster-picker", McRosterPicker);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-roster-picker": McRosterPicker;
  }
}
