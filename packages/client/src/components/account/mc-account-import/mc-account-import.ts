import { McAccountImport } from "./McAccountImport.js";

if (!customElements.get("mc-account-import")) {
  customElements.define("mc-account-import", McAccountImport);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-import": McAccountImport;
  }
}
