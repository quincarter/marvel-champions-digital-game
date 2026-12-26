import { McAftermathRecap } from "./McAftermathRecap.js";

if (!customElements.get("mc-aftermath-recap")) {
  customElements.define("mc-aftermath-recap", McAftermathRecap);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-aftermath-recap": McAftermathRecap;
  }
}
