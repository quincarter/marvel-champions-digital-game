import { McSettingsOffer } from "./McSettingsOffer.js";

if (!customElements.get("mc-settings-offer")) customElements.define("mc-settings-offer", McSettingsOffer);

declare global {
  interface HTMLElementTagNameMap {
    "mc-settings-offer": McSettingsOffer;
  }
}

export { McSettingsOffer };
