import { McRosterPairs } from "./McRosterPairs.js";

if (!customElements.get("mc-roster-pairs")) {
  customElements.define("mc-roster-pairs", McRosterPairs);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-roster-pairs": McRosterPairs;
  }
}
