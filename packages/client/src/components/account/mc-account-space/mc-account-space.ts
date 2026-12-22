import { McAccountSpace } from "./McAccountSpace.js";

if (!customElements.get("mc-account-space")) customElements.define("mc-account-space", McAccountSpace);

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-space": McAccountSpace;
  }
}
