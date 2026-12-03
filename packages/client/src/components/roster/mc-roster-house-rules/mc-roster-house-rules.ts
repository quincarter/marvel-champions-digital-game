import { McRosterHouseRules } from "./McRosterHouseRules.js";

if (!customElements.get("mc-roster-house-rules")) {
  customElements.define("mc-roster-house-rules", McRosterHouseRules);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-roster-house-rules": McRosterHouseRules;
  }
}
