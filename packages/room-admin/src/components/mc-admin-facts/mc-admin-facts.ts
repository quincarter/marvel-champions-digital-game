import { McAdminFacts } from "./McAdminFacts.js";

export { McAdminFacts };

if (!customElements.get("mc-admin-facts")) {
  customElements.define("mc-admin-facts", McAdminFacts);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-facts": McAdminFacts;
  }
}
