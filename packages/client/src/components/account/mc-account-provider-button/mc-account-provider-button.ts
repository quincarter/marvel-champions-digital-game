import { McAccountProviderButton } from "./McAccountProviderButton.js";

if (!customElements.get("mc-account-provider-button")) {
  customElements.define("mc-account-provider-button", McAccountProviderButton);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-provider-button": McAccountProviderButton;
  }
}
