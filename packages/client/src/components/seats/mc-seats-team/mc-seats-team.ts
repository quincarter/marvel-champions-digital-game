import { McSeatsTeam } from "./McSeatsTeam.js";

if (!customElements.get("mc-seats-team")) {
  customElements.define("mc-seats-team", McSeatsTeam);
}
