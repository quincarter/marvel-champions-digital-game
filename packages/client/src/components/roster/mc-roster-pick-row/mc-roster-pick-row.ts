import { McRosterPickRow } from "./McRosterPickRow.js";

if (!customElements.get("mc-roster-pick-row")) {
  customElements.define("mc-roster-pick-row", McRosterPickRow);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-roster-pick-row": McRosterPickRow;
  }
}
