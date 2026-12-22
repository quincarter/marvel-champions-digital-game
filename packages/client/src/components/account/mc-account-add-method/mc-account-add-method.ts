import { McAccountAddMethod } from "./McAccountAddMethod.js";

if (!customElements.get("mc-account-add-method")) {
  customElements.define("mc-account-add-method", McAccountAddMethod);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-add-method": McAccountAddMethod;
  }
}
