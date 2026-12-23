import { McAccountMethods } from "./McAccountMethods.js";

if (!customElements.get("mc-account-methods")) customElements.define("mc-account-methods", McAccountMethods);

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-methods": McAccountMethods;
  }
}
