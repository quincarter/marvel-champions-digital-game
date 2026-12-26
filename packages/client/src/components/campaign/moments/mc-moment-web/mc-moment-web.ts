import { McMomentWeb } from "./McMomentWeb.js";

if (!customElements.get("mc-moment-web")) {
  customElements.define("mc-moment-web", McMomentWeb);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-moment-web": McMomentWeb;
  }
}
