import { McAccountSignIn } from "./McAccountSignIn.js";

if (!customElements.get("mc-account-sign-in")) {
  customElements.define("mc-account-sign-in", McAccountSignIn);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-sign-in": McAccountSignIn;
  }
}
