import { McMomentWanted } from "./McMomentWanted.js";

if (!customElements.get("mc-moment-wanted")) {
  customElements.define("mc-moment-wanted", McMomentWanted);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-moment-wanted": McMomentWanted;
  }
}
