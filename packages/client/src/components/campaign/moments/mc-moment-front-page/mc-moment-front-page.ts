import { McMomentFrontPage } from "./McMomentFrontPage.js";

if (!customElements.get("mc-moment-front-page")) {
  customElements.define("mc-moment-front-page", McMomentFrontPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-moment-front-page": McMomentFrontPage;
  }
}
