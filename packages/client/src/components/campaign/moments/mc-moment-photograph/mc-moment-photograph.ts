import { McMomentPhotograph } from "./McMomentPhotograph.js";

if (!customElements.get("mc-moment-photograph")) {
  customElements.define("mc-moment-photograph", McMomentPhotograph);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-moment-photograph": McMomentPhotograph;
  }
}
