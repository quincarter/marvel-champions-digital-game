import { McAftermathDecline } from "./McAftermathDecline.js";

if (!customElements.get("mc-aftermath-decline")) {
  customElements.define("mc-aftermath-decline", McAftermathDecline);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-aftermath-decline": McAftermathDecline;
  }
}
