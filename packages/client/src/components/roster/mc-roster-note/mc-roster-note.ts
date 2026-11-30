import { McRosterNote } from "./McRosterNote.js";

if (!customElements.get("mc-roster-note")) {
  customElements.define("mc-roster-note", McRosterNote);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-roster-note": McRosterNote;
  }
}
