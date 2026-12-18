import { McMediaSetupRoute } from "./McMediaSetupRoute.js";

if (!customElements.get("mc-media-setup-route")) customElements.define("mc-media-setup-route", McMediaSetupRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-media-setup-route": McMediaSetupRoute;
  }
}

export { McMediaSetupRoute };
