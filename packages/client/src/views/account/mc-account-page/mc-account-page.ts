import { McAccountPage } from "./McAccountPage.js";

if (!customElements.get("mc-account-page")) {
  customElements.define("mc-account-page", McAccountPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-page": McAccountPage;
  }
}
