import { McAdminSteps } from "./McAdminSteps.js";

export { McAdminSteps };

if (!customElements.get("mc-admin-steps")) {
  customElements.define("mc-admin-steps", McAdminSteps);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-steps": McAdminSteps;
  }
}
