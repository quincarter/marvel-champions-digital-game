import { McAccountExistingSaves } from "./McAccountExistingSaves.js";

if (!customElements.get("mc-account-existing-saves")) {
  customElements.define("mc-account-existing-saves", McAccountExistingSaves);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-existing-saves": McAccountExistingSaves;
  }
}
