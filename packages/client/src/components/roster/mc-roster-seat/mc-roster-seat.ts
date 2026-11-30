import { McRosterSeat } from "./McRosterSeat.js";

if (!customElements.get("mc-roster-seat")) {
  customElements.define("mc-roster-seat", McRosterSeat);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-roster-seat": McRosterSeat;
  }
}
