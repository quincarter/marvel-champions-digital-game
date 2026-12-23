import { McAccountReplace } from "./McAccountReplace.js";

if (!customElements.get("mc-account-replace")) {
  customElements.define("mc-account-replace", McAccountReplace);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-replace": McAccountReplace;
  }
}
