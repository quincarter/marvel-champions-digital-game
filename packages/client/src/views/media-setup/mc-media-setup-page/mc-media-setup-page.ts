import { McMediaSetupPage } from "./McMediaSetupPage.js";

if (!customElements.get("mc-media-setup-page")) customElements.define("mc-media-setup-page", McMediaSetupPage);

declare global {
  interface HTMLElementTagNameMap {
    "mc-media-setup-page": McMediaSetupPage;
  }
}

export { McMediaSetupPage };
