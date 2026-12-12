import { McAdminGate } from "./McAdminGate.js";

export { McAdminGate };

if (!customElements.get("mc-admin-gate")) {
  customElements.define("mc-admin-gate", McAdminGate);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-gate": McAdminGate;
  }
}
