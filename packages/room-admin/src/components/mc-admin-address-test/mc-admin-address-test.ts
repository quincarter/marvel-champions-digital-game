import { McAdminAddressTest } from "./McAdminAddressTest.js";

export { McAdminAddressTest };

if (!customElements.get("mc-admin-address-test")) {
  customElements.define("mc-admin-address-test", McAdminAddressTest);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-address-test": McAdminAddressTest;
  }
  interface HTMLElementEventMap {
    "mc-admin-test": CustomEvent<undefined>;
  }
}
