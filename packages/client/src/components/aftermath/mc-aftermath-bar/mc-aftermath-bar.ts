import { McAftermathBar } from "./McAftermathBar.js";

if (!customElements.get("mc-aftermath-bar")) {
  customElements.define("mc-aftermath-bar", McAftermathBar);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-aftermath-bar": McAftermathBar;
  }
}
